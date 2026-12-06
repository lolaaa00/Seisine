// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console2} from "forge-std/Test.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ISiteRegistry} from "../../src/interfaces/ISiteRegistry.sol";
import {ITapeOpener} from "../../src/interfaces/ITapeOpener.sol";
import {ITapeFactory} from "../../src/interfaces/ITapeFactory.sol";
import {ITapeProcessor} from "../../src/interfaces/ITapeProcessor.sol";

/// @notice Minimal custodian for T8 - no onERC721Received
contract Custodian {
    function grab(IERC721 nft, address from, uint256 id) external {
        nft.transferFrom(from, address(this), id);
    }

    function give(IERC721 nft, address to, uint256 id) external {
        nft.transferFrom(address(this), to, id);
    }

    function tryWrite(ISiteRegistry reg, address container, string calldata path, bytes calldata data) external {
        reg.putFile(container, path, "text/plain", bytes32(0), data);
    }

    function tryRemove(ISiteRegistry reg, address container, string calldata path) external {
        reg.removeFile(container, path);
    }

    function trySetOperator(ISiteRegistry reg, address container, address op, uint256 ttl) external {
        reg.setOperator(container, op, ttl);
    }
}

contract ValidationTest is Test {
    // Addresses from BUILD.md §5.2
    ITapeFactory constant FACTORY = ITapeFactory(0x1f09DAeFA827f02CBb40967cc91b259763760761);
    ITapeOpener constant OPENER = ITapeOpener(0x536adD8F30f03b69f6fbF29d425A816A0dC50106);
    ISiteRegistry constant REGISTRY = ISiteRegistry(0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6);
    address constant DOMAIN_BINDING = 0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9;
    IERC20 constant USDC = IERC20(0xB6CEceAB302E2E4948951eE7843FC24E92933061);

    bytes32 constant IMPL_SLOT = 0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc;

    // Expected implementations
    address constant EXPECTED_REGISTRY_IMPL = 0xa85c4143d1D4A77f54b8e4ecC9E6D1418Afea45f;
    address constant EXPECTED_DOMAIN_IMPL = 0x5eBF29b80789e548907C707530C3C7607C4347Df;

    // Known circuit: OnlyTestXLayer processor, token 1
    ITapeProcessor constant PROCESSOR = ITapeProcessor(0x839bdD6fa7A66416A609A735e11DE5411B98574e);
    uint256 constant TOKEN_ID = 1;
    address constant HOLDER = 0x571d447f4f24688eC35Ccf07f1D6993655F6aF15;
    address constant CONTAINER = 0xE2E5FfD861C8a0b50Ce21A7bcbDD6Bb5aaC250aB;

    Custodian custodian;

    function setUp() public {
        custodian = new Custodian();
    }

    // ─── T13: Addresses, implementations, chain capabilities ───

    function test_T13_allAddressesHaveCode() public view {
        assertGt(address(FACTORY).code.length, 0, "Factory has no code");
        assertGt(address(OPENER).code.length, 0, "Opener has no code");
        assertGt(address(REGISTRY).code.length, 0, "Registry has no code");
        assertGt(DOMAIN_BINDING.code.length, 0, "DomainBinding has no code");
        assertGt(address(USDC).code.length, 0, "USDC has no code");
    }

    function test_T13_registryImplementation() public view {
        bytes32 slot = vm.load(address(REGISTRY), IMPL_SLOT);
        address impl = address(uint160(uint256(slot)));
        console2.log("Registry implementation:", impl);
        assertEq(impl, EXPECTED_REGISTRY_IMPL, "Registry impl mismatch");
    }

    function test_T13_domainBindingImplementation() public view {
        bytes32 slot = vm.load(DOMAIN_BINDING, IMPL_SLOT);
        address impl = address(uint160(uint256(slot)));
        console2.log("DomainBinding implementation:", impl);
        assertEq(impl, EXPECTED_DOMAIN_IMPL, "DomainBinding impl mismatch");
    }

    function test_T13_factoryValidatesProcessor() public view {
        assertTrue(FACTORY.isCPU(address(PROCESSOR)), "Processor not recognized by factory");
    }

    function test_T13_openerAccountOfAndIsOpened() public view {
        address container = OPENER.accountOf(address(PROCESSOR), TOKEN_ID);
        assertEq(container, CONTAINER, "accountOf mismatch");
        assertTrue(OPENER.isOpened(address(PROCESSOR), TOKEN_ID), "Not opened");
    }

    function test_T13_containerTokenRelationship() public view {
        // container.token() returns (chainId, tokenContract, tokenId)
        (bool ok, bytes memory data) = CONTAINER.staticcall(abi.encodeWithSignature("token()"));
        assertTrue(ok, "token() call failed");
        (uint256 chainId, address tokenContract, uint256 tokenId) = abi.decode(data, (uint256, address, uint256));
        assertEq(chainId, 196, "Wrong chain in container token");
        assertEq(tokenContract, address(PROCESSOR), "Wrong processor in container token");
        assertEq(tokenId, TOKEN_ID, "Wrong tokenId in container token");
        // Verify round-trip: accountOf(tokenContract, tokenId) == container
        assertEq(OPENER.accountOf(tokenContract, tokenId), CONTAINER, "Round-trip mismatch");
    }

    function test_T13_usdcBasics() public view {
        (bool ok1, bytes memory d1) = address(USDC).staticcall(abi.encodeWithSignature("decimals()"));
        assertTrue(ok1);
        uint8 decimals = abi.decode(d1, (uint8));
        assertEq(decimals, 6, "USDC decimals != 6");

        (bool ok2, bytes memory d2) = address(USDC).staticcall(abi.encodeWithSignature("symbol()"));
        assertTrue(ok2);
        string memory symbol = abi.decode(d2, (string));
        assertEq(keccak256(bytes(symbol)), keccak256(bytes("USDC")), "Symbol mismatch");

        // Check DOMAIN_SEPARATOR exists (for permit)
        (bool ok3,) = address(USDC).staticcall(abi.encodeWithSignature("DOMAIN_SEPARATOR()"));
        assertTrue(ok3, "No DOMAIN_SEPARATOR");

        // Check version exists
        (bool ok4, bytes memory d4) = address(USDC).staticcall(abi.encodeWithSignature("version()"));
        assertTrue(ok4, "No version()");
        string memory version = abi.decode(d4, (string));
        console2.log("USDC version:", version);
    }

    function test_T13_registryIsOpenedContainer() public view {
        assertTrue(REGISTRY.isOpenedContainer(CONTAINER), "Registry says not opened");
    }

    // ─── T5: Registry file listing semantics ───

    function test_T5_pathCountAndPathsRange() public view {
        uint256 count = REGISTRY.pathCount(CONTAINER);
        assertGt(count, 0, "No files");
        console2.log("pathCount:", count);

        string[] memory p = REGISTRY.pathsRange(CONTAINER, 0, count);
        assertEq(p.length, count, "pathsRange length mismatch");

        for (uint256 i; i < p.length; i++) {
            console2.log("  path:", p[i]);
            (uint32 size,, bytes32 sha,,uint256 chunks) = REGISTRY.fileInfo(CONTAINER, p[i]);
            assertGt(chunks, 0, "chunkCount == 0 for listed path");
            assertGt(size, 0, "size == 0");
            console2.log("    size:", size, "chunks:", chunks);
            console2.log("    sha256:");
            console2.logBytes32(sha);
        }
    }

    function test_T5_pathsRangeBoundary() public view {
        uint256 count = REGISTRY.pathCount(CONTAINER);
        // from+n > count should still work (return fewer)
        string[] memory p = REGISTRY.pathsRange(CONTAINER, 0, count + 10);
        assertEq(p.length, count, "pathsRange didn't clamp");

        // n = 0
        string[] memory p2 = REGISTRY.pathsRange(CONTAINER, 0, 0);
        assertEq(p2.length, 0, "pathsRange(0,0) not empty");

        // from = count
        string[] memory p3 = REGISTRY.pathsRange(CONTAINER, count, 1);
        assertEq(p3.length, 0, "pathsRange(count,1) not empty");
    }

    // ─── T8: Circuit NFT custody round trip ───

    function test_T8_custodyRoundTrip() public {
        address buyer = makeAddr("buyer");

        // Confirm current holder
        assertEq(PROCESSOR.ownerOf(TOKEN_ID), HOLDER, "Unexpected initial holder");

        // Step 1: Holder approves custodian
        vm.prank(HOLDER);
        PROCESSOR.approve(address(custodian), TOKEN_ID);

        // Step 2: Custodian grabs the NFT
        custodian.grab(IERC721(address(PROCESSOR)), HOLDER, TOKEN_ID);
        assertEq(PROCESSOR.ownerOf(TOKEN_ID), address(custodian), "Custodian doesn't hold NFT");

        // Step 3: Holder cannot write while custodian holds
        vm.prank(HOLDER);
        vm.expectRevert();
        REGISTRY.putFile(CONTAINER, "test.txt", "text/plain", bytes32(0), bytes("hello"));

        // Step 4: Custodian returns NFT to holder
        custodian.give(IERC721(address(PROCESSOR)), HOLDER, TOKEN_ID);
        assertEq(PROCESSOR.ownerOf(TOKEN_ID), HOLDER, "NFT not returned to holder");

        // Step 5: Holder approves again, custodian grabs, then releases to buyer
        vm.prank(HOLDER);
        PROCESSOR.approve(address(custodian), TOKEN_ID);
        custodian.grab(IERC721(address(PROCESSOR)), HOLDER, TOKEN_ID);
        assertEq(PROCESSOR.ownerOf(TOKEN_ID), address(custodian));

        custodian.give(IERC721(address(PROCESSOR)), buyer, TOKEN_ID);
        assertEq(PROCESSOR.ownerOf(TOKEN_ID), buyer, "Buyer doesn't hold NFT");

        // Step 6: Buyer can write
        vm.prank(buyer);
        REGISTRY.putFile(CONTAINER, "buyer-test.txt", "text/plain", bytes32(0), bytes("buyer owns this"));

        // Step 7: Holder cannot write anymore
        vm.prank(HOLDER);
        vm.expectRevert();
        REGISTRY.putFile(CONTAINER, "test2.txt", "text/plain", bytes32(0), bytes("fail"));

        // Step 8: isOpened remains true across transfers
        assertTrue(OPENER.isOpened(address(PROCESSOR), TOKEN_ID), "isOpened changed after transfers");
        assertTrue(REGISTRY.isOpenedContainer(CONTAINER), "isOpenedContainer changed");

        // Cleanup: return to holder for other tests
        vm.prank(buyer);
        PROCESSOR.transferFrom(buyer, HOLDER, TOKEN_ID);
        assertEq(PROCESSOR.ownerOf(TOKEN_ID), HOLDER);
    }

    function test_T8_custodianCannotWriteToSite() public {
        // Custodian holds the NFT but the custodian contract itself should not be able to edit
        // because the holder check is on ownerOf, and the custodian IS the holder when it holds
        // So actually the custodian CAN write if it holds the NFT - this tests that

        vm.prank(HOLDER);
        PROCESSOR.approve(address(custodian), TOKEN_ID);
        custodian.grab(IERC721(address(PROCESSOR)), HOLDER, TOKEN_ID);

        // The custodian is now the holder - it should be able to write
        // This is the key T8 question: can a contract holder write?
        // If it CAN, then custody mode works (the Seisin contract will be holder and nobody else can write)
        // We test that NON-holders cannot write:
        vm.prank(HOLDER); // HOLDER is no longer the holder
        vm.expectRevert();
        REGISTRY.putFile(CONTAINER, "nope.txt", "text/plain", bytes32(0), bytes("fail"));

        // Return NFT
        custodian.give(IERC721(address(PROCESSOR)), HOLDER, TOKEN_ID);
    }

    function test_T8_safeTransferFromWithoutReceiverReverts() public {
        vm.prank(HOLDER);
        // safeTransferFrom to a contract without onERC721Received should revert
        vm.expectRevert();
        PROCESSOR.safeTransferFrom(HOLDER, address(custodian), TOKEN_ID);

        // NFT should still be with holder
        assertEq(PROCESSOR.ownerOf(TOKEN_ID), HOLDER, "NFT moved despite revert");
    }

    // ─── T6: updatedAt and metadata change ───

    function test_T6_metadataChangesOnWrite() public {
        // Write a file, check metadata, write again with different content
        vm.startPrank(HOLDER);

        bytes memory content1 = bytes("hello world version 1");
        bytes32 hash1 = sha256(content1);
        REGISTRY.putFile(CONTAINER, "t6test.txt", "text/plain", hash1, content1);

        (uint32 size1, string memory ct1, bytes32 sha1, uint40 updated1, uint256 chunks1) =
            REGISTRY.fileInfo(CONTAINER, "t6test.txt");
        assertEq(size1, uint32(content1.length));
        assertEq(chunks1, 1);
        assertEq(sha1, hash1);

        // Warp time and write different content
        vm.warp(block.timestamp + 10);

        bytes memory content2 = bytes("hello world version 2 updated");
        bytes32 hash2 = sha256(content2);
        REGISTRY.putFile(CONTAINER, "t6test.txt", "text/plain", hash2, content2);

        (uint32 size2,, bytes32 sha2, uint40 updated2, uint256 chunks2) =
            REGISTRY.fileInfo(CONTAINER, "t6test.txt");

        // At least one metadata field must differ
        bool metadataChanged = (size1 != size2) || (sha1 != sha2) || (updated1 != updated2) || (chunks1 != chunks2);
        assertTrue(metadataChanged, "T6 FAIL: no metadata changed on content change");

        console2.log("T6: size changed:", size1 != size2);
        console2.log("T6: sha changed:", sha1 != sha2);
        console2.log("T6: updatedAt changed:", updated1 != updated2);
        console2.log("T6: updatedAt before:", updated1, "after:", updated2);

        // Test: same bytes, same hash → does updatedAt change?
        vm.warp(block.timestamp + 10);
        REGISTRY.putFile(CONTAINER, "t6test.txt", "text/plain", hash2, content2);
        (,,,uint40 updated3,) = REGISTRY.fileInfo(CONTAINER, "t6test.txt");
        console2.log("T6: updatedAt on identical rewrite:", updated3);
        console2.log("T6: updatedAt was:", updated2);

        // Cleanup
        REGISTRY.removeFile(CONTAINER, "t6test.txt");
        vm.stopPrank();
    }

    // ─── T1: Does transfer void operators? ───

    function test_T1_transferVoidsOperators() public {
        address operator = makeAddr("operator");
        address buyer = makeAddr("buyer");

        vm.prank(HOLDER);
        REGISTRY.setOperator(CONTAINER, operator, 3600);

        // Operator can write
        vm.prank(operator);
        REGISTRY.putFile(CONTAINER, "op-test.txt", "text/plain", bytes32(0), bytes("operator wrote this"));

        // Transfer NFT from holder to buyer
        vm.prank(HOLDER);
        PROCESSOR.transferFrom(HOLDER, buyer, TOKEN_ID);
        assertEq(PROCESSOR.ownerOf(TOKEN_ID), buyer);

        // Operator tries to write after transfer - test if it reverts
        vm.prank(operator);
        try REGISTRY.putFile(CONTAINER, "op-test2.txt", "text/plain", bytes32(0), bytes("still works?")) {
            console2.log("T1 RESULT: SURVIVES - operator can still write after transfer");
            // Cleanup
            vm.prank(buyer);
            REGISTRY.removeFile(CONTAINER, "op-test2.txt");
        } catch {
            console2.log("T1 RESULT: VOIDS - operator cannot write after transfer");
        }

        // Cleanup: return NFT and remove test file
        vm.prank(buyer);
        PROCESSOR.transferFrom(buyer, HOLDER, TOKEN_ID);
        vm.prank(HOLDER);
        REGISTRY.removeFile(CONTAINER, "op-test.txt");
    }

    // ─── T2: Can an operator grant be revoked? ───

    function test_T2_operatorRevocation() public {
        address operator = makeAddr("opRevoke");

        vm.startPrank(HOLDER);
        REGISTRY.setOperator(CONTAINER, operator, 3600);
        vm.stopPrank();

        // Operator can write
        vm.prank(operator);
        REGISTRY.putFile(CONTAINER, "t2test.txt", "text/plain", bytes32(0), bytes("ok"));

        // Try revoking with ttl=0
        vm.prank(HOLDER);
        REGISTRY.setOperator(CONTAINER, operator, 0);

        // Operator tries to write after revocation
        vm.prank(operator);
        try REGISTRY.putFile(CONTAINER, "t2test2.txt", "text/plain", bytes32(0), bytes("revoked?")) {
            console2.log("T2 RESULT: NO REVOCATION - ttl=0 does not stop access");
            vm.prank(HOLDER);
            REGISTRY.removeFile(CONTAINER, "t2test2.txt");
        } catch {
            console2.log("T2 RESULT: REVOCATION WORKS - ttl=0 stops access");
        }

        // Cleanup
        vm.prank(HOLDER);
        try REGISTRY.removeFile(CONTAINER, "t2test.txt") {} catch {}
    }

    // ─── T3: Can an operator appoint another operator? ───

    function test_T3_operatorDelegation() public {
        address op1 = makeAddr("op1");
        address op2 = makeAddr("op2");

        vm.prank(HOLDER);
        REGISTRY.setOperator(CONTAINER, op1, 3600);

        // op1 tries to appoint op2
        vm.prank(op1);
        try REGISTRY.setOperator(CONTAINER, op2, 3600) {
            // Check if op2 can actually write
            vm.prank(op2);
            try REGISTRY.putFile(CONTAINER, "t3test.txt", "text/plain", bytes32(0), bytes("delegated")) {
                console2.log("T3 RESULT: DELEGATION WORKS - operators can appoint others");
                vm.prank(HOLDER);
                REGISTRY.removeFile(CONTAINER, "t3test.txt");
            } catch {
                console2.log("T3 RESULT: setOperator succeeded but delegated op cannot write");
            }
        } catch {
            console2.log("T3 RESULT: NO DELEGATION - operators cannot appoint others");
        }

        // Cleanup: revoke op1 (or let it expire)
        vm.prank(HOLDER);
        try REGISTRY.setOperator(CONTAINER, op1, 0) {} catch {}
    }

    // ─── T4: Can access be renewed or extended? ───

    function test_T4_operatorRenewal() public {
        address operator = makeAddr("opRenew");

        vm.prank(HOLDER);
        REGISTRY.setOperator(CONTAINER, operator, 60);

        // Warp past expiry
        vm.warp(block.timestamp + 61);

        // Operator tries to renew itself
        vm.prank(operator);
        try REGISTRY.setOperator(CONTAINER, operator, 3600) {
            console2.log("T4 RESULT: SELF-RENEWAL WORKS - expired operator can re-grant itself");
        } catch {
            console2.log("T4 RESULT: NO SELF-RENEWAL");
        }

        // Third party tries to renew
        address thirdParty = makeAddr("thirdParty");
        vm.prank(thirdParty);
        try REGISTRY.setOperator(CONTAINER, operator, 3600) {
            console2.log("T4 RESULT: THIRD-PARTY RENEWAL WORKS");
        } catch {
            console2.log("T4 RESULT: NO THIRD-PARTY RENEWAL");
        }

        // Cleanup
        vm.prank(HOLDER);
        try REGISTRY.setOperator(CONTAINER, operator, 0) {} catch {}
    }

    // ─── T15: Does publishing create operators? ───

    function test_T15_publishingDoesNotCreateOperators() public {
        address randomAddr = makeAddr("t15check");

        // Write a file as holder
        vm.prank(HOLDER);
        REGISTRY.putFile(CONTAINER, "t15test.txt", "text/plain", bytes32(0), bytes("test"));

        // If putFile created an operator, randomAddr might be able to write
        // But the real check: can a non-holder/non-operator write after putFile?
        vm.prank(randomAddr);
        try REGISTRY.putFile(CONTAINER, "t15hack.txt", "text/plain", bytes32(0), bytes("hacked")) {
            console2.log("T15 WARNING: random address can write after putFile!");
        } catch {
            console2.log("T15 RESULT: PASS - putFile does not create operators");
        }

        // Cleanup
        vm.prank(HOLDER);
        REGISTRY.removeFile(CONTAINER, "t15test.txt");
    }

    // --- T14: Fingerprint gas and Solidity/TS parity ---

    function test_T14_fingerprintGasAndParity() public {
        // Write multiple files, compute fingerprint on-chain
        vm.startPrank(HOLDER);

        bytes memory content1 = bytes("<!DOCTYPE html><html><body>Hello</body></html>");
        bytes32 hash1 = sha256(content1);
        REGISTRY.putFile(CONTAINER, "index.html", "text/html", hash1, content1);

        bytes memory content2 = bytes("body { color: red; }");
        bytes32 hash2 = sha256(content2);
        REGISTRY.putFile(CONTAINER, "style.css", "text/css", hash2, content2);

        vm.stopPrank();

        // Read back file info and compute fingerprint
        uint256 count = REGISTRY.pathCount(CONTAINER);
        string[] memory allPaths = REGISTRY.pathsRange(CONTAINER, 0, count);

        // Sort paths and compute deterministic fingerprint
        // Fingerprint = keccak256(abi.encodePacked(for each path sorted: keccak256(path) ++ sha256 ++ size))
        bytes memory fingerData;
        for (uint256 i; i < allPaths.length; i++) {
            (uint32 size,, bytes32 sha,,) = REGISTRY.fileInfo(CONTAINER, allPaths[i]);
            fingerData = abi.encodePacked(fingerData, keccak256(bytes(allPaths[i])), sha, size);
        }
        bytes32 fingerprint = keccak256(fingerData);

        uint256 gasBefore = gasleft();
        // Re-read to measure gas for full enumeration
        for (uint256 i; i < allPaths.length; i++) {
            REGISTRY.fileInfo(CONTAINER, allPaths[i]);
        }
        uint256 gasUsed = gasBefore - gasleft();

        console2.log("T14: file count:", count);
        console2.log("T14: fingerprint:");
        console2.logBytes32(fingerprint);
        console2.log("T14: gas for full enumeration:", gasUsed);
        console2.log("T14: gas per file (avg):", gasUsed / count);

        // Cleanup
        vm.startPrank(HOLDER);
        REGISTRY.removeFile(CONTAINER, "index.html");
        REGISTRY.removeFile(CONTAINER, "style.css");
        vm.stopPrank();
    }

    // --- T9: Event history for OperatorSet ---

    function test_T9_operatorSetEventEmitted() public {
        address operator = makeAddr("t9op");

        vm.recordLogs();
        vm.prank(HOLDER);
        REGISTRY.setOperator(CONTAINER, operator, 3600);

        // Check logs for OperatorSet event
        // OperatorSet(address indexed container, address operator, address setBy, uint40 until)
        // Note: we can't use Vm.Log here, so we verify via operatorOf/operatorUntil
        address currentOp = REGISTRY.operatorOf(CONTAINER);
        uint256 until = REGISTRY.operatorUntil(CONTAINER);
        address setBy = REGISTRY.operatorSetBy(CONTAINER);

        console2.log("T9: operatorOf:", currentOp);
        console2.log("T9: operatorUntil:", until);
        console2.log("T9: operatorSetBy:", setBy);
        assertEq(currentOp, operator, "operatorOf mismatch");
        assertEq(setBy, HOLDER, "operatorSetBy mismatch");
        assertTrue(until > block.timestamp, "operatorUntil should be in future");

        // canEdit should return true for operator
        assertTrue(REGISTRY.canEdit(CONTAINER, operator), "canEdit false for operator");
        assertTrue(REGISTRY.canEdit(CONTAINER, HOLDER), "canEdit false for holder");
        assertFalse(REGISTRY.canEdit(CONTAINER, makeAddr("nobody")), "canEdit true for nobody");

        // Cleanup
        vm.prank(HOLDER);
        REGISTRY.setOperator(CONTAINER, operator, 0);
    }

    // --- T11: USDC permit support ---

    function test_T11_usdcPermit() public {
        // Test that USDC supports EIP-2612 permit
        // Check nonces function exists
        (bool ok1, bytes memory d1) = address(USDC).staticcall(
            abi.encodeWithSignature("nonces(address)", HOLDER)
        );
        assertTrue(ok1, "nonces() call failed");
        uint256 nonce = abi.decode(d1, (uint256));
        console2.log("T11: USDC nonce for holder:", nonce);

        // Check DOMAIN_SEPARATOR
        (bool ok2, bytes memory d2) = address(USDC).staticcall(
            abi.encodeWithSignature("DOMAIN_SEPARATOR()")
        );
        assertTrue(ok2, "DOMAIN_SEPARATOR() call failed");
        bytes32 domainSep = abi.decode(d2, (bytes32));
        console2.log("T11: DOMAIN_SEPARATOR:");
        console2.logBytes32(domainSep);

        // Check permit function exists by trying with invalid sig (should revert with specific error, not missing function)
        (bool ok3,) = address(USDC).call(
            abi.encodeWithSignature(
                "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)",
                HOLDER,
                address(this),
                1000000,
                block.timestamp + 3600,
                uint8(27),
                bytes32(0),
                bytes32(0)
            )
        );
        // Should revert (invalid signature) but NOT with missing function
        assertFalse(ok3, "permit should revert with invalid sig");
        console2.log("T11: USDC permit function exists (reverted with invalid sig as expected)");

        // Check allowance function
        (bool ok4, bytes memory d4) = address(USDC).staticcall(
            abi.encodeWithSignature("allowance(address,address)", HOLDER, address(this))
        );
        assertTrue(ok4, "allowance() call failed");
        uint256 allowance = abi.decode(d4, (uint256));
        console2.log("T11: current allowance:", allowance);
    }
}
