// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import {Seisin} from "../../src/Seisin.sol";
import {MockUSDC, MockProcessor, MockFactory, MockOpener, MockSiteRegistry} from "./Mocks.sol";

contract SeisinTestBase is Test {
    Seisin public seisin;
    MockUSDC public usdc;
    MockProcessor public processor;
    MockFactory public factory;
    MockOpener public opener;
    MockSiteRegistry public registry;

    address public treasury = makeAddr("treasury");
    address public seller = makeAddr("seller");
    address public buyer = makeAddr("buyer");
    address public reviewer = makeAddr("reviewer");

    uint256 public constant TOKEN_ID = 1;
    address public container;
    uint128 public constant PRICE = 100e6; // 100 USDC
    uint256 public constant FEE_BPS = 100; // 1%
    uint128 public constant MIN_PRICE = 1e6;
    uint128 public constant MAX_PRICE = 1_000_000e6;
    uint256 public constant MAX_FILES = 40;
    uint32 public constant WINDOW = 1 hours;

    bytes32 internal constant MANIFEST_PATH_HASH = keccak256(bytes("/.seisin/manifest.json"));

    function setUp() public virtual {
        usdc = new MockUSDC();
        processor = new MockProcessor();
        factory = new MockFactory();
        opener = new MockOpener();
        registry = new MockSiteRegistry();

        factory.addCPU(address(processor));

        processor.mintId(seller, TOKEN_ID);

        container = makeAddr("container");
        opener.setOpened(address(processor), TOKEN_ID, container);

        _setupSiteFiles(container);

        seisin = new Seisin(
            address(usdc),
            address(factory),
            address(opener),
            address(registry),
            treasury,
            FEE_BPS,
            MIN_PRICE,
            MAX_PRICE,
            true, // custody
            0,    // META integrity
            true, // listing sorted
            MAX_FILES,
            0     // maxContentBytes (not needed for META)
        );

        usdc.mint(buyer, 10_000_000e6);
        vm.prank(buyer);
        usdc.approve(address(seisin), type(uint256).max);

        vm.prank(seller);
        processor.approve(address(seisin), TOKEN_ID);
    }

    function _setupSiteFiles(address cont) internal {
        registry.addFile(cont, "/.seisin/manifest.json", 100, "application/json", bytes32(uint256(1)), uint40(block.timestamp), hex"01");
        registry.addFile(cont, "/index.html", 500, "text/html", bytes32(uint256(2)), uint40(block.timestamp), hex"02");
        registry.setFallbackPath(cont, "/index.html");
    }

    function _defaultOpenParams() internal view returns (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) {
        p = Seisin.OpenParams({
            nft: address(processor),
            tokenId: TOKEN_ID,
            buyer: buyer,
            reviewer: reviewer,
            price: PRICE,
            sellerPayout: address(0),
            buyerRefund: address(0),
            buyerReceiver: address(0)
        });
        w = Seisin.OpenWindows({
            fundWindow: WINDOW,
            submitWindow: WINDOW,
            reviewWindow: WINDOW,
            correctionWindow: WINDOW,
            disputeWindow: WINDOW
        });
    }

    function _openDeal() internal returns (uint256 id) {
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        vm.prank(seller);
        id = seisin.open(p, w, "");
    }

    function _openAndFund() internal returns (uint256 id) {
        id = _openDeal();
        vm.prank(buyer);
        seisin.fund(id);
    }

    function _openFundSubmit() internal returns (uint256 id) {
        id = _openAndFund();
        vm.prank(seller);
        seisin.submit(id, "");
    }
}
