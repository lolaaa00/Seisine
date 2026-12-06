// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {IERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";

// ──────── Mock USDC ────────

contract MockUSDC is ERC20 {
    uint8 private _decimals = 6;
    bool public shouldFail;
    bool public feeOnTransfer;
    bool public reentrant;
    address public reentrantTarget;
    bytes public reentrantData;

    constructor() ERC20("USD Coin", "USDC") {}

    function decimals() public view override returns (uint8) { return _decimals; }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function setFail(bool f) external { shouldFail = f; }
    function setFeeOnTransfer(bool f) external { feeOnTransfer = f; }

    function setReentrant(address target, bytes calldata data) external {
        reentrant = true;
        reentrantTarget = target;
        reentrantData = data;
    }

    function clearReentrant() external {
        reentrant = false;
    }

    function transferFrom(address from, address to, uint256 amount) public override returns (bool) {
        if (shouldFail) return false;
        if (reentrant) {
            reentrant = false;
            (bool ok,) = reentrantTarget.call(reentrantData);
            require(ok);
        }
        if (feeOnTransfer && amount > 0) {
            super.transferFrom(from, to, amount - 1);
            _burn(to, 0); // just to consume gas
            return true;
        }
        return super.transferFrom(from, to, amount);
    }

    function transfer(address to, uint256 amount) public override returns (bool) {
        if (shouldFail) return false;
        return super.transfer(to, amount);
    }

    function permit(address owner, address spender, uint256 value, uint256 deadline, uint8, bytes32, bytes32) external {
        require(block.timestamp <= deadline, "expired");
        _approve(owner, spender, value);
    }

    // EIP-2612 stubs
    function nonces(address) external pure returns (uint256) { return 0; }
    function DOMAIN_SEPARATOR() external pure returns (bytes32) { return bytes32(0); }
}

// ──────── Mock NFT (Processor) ────────

contract MockProcessor is ERC721 {
    uint256 public nextTokenId = 1;

    constructor() ERC721("TapeProcessor", "TAPE") {}

    function mint(address to) external returns (uint256 id) {
        id = nextTokenId++;
        _mint(to, id);
    }

    function mintId(address to, uint256 id) external {
        _mint(to, id);
    }
}

// ──────── Mock Factory ────────

contract MockFactory {
    mapping(address => bool) public cpus;

    function addCPU(address nft) external {
        cpus[nft] = true;
    }

    function isCPU(address nft) external view returns (bool) {
        return cpus[nft];
    }
}

// ──────── Mock Opener ────────

contract MockOpener {
    mapping(bytes32 => bool) public opened;
    mapping(bytes32 => address) public accounts;

    function setOpened(address nft, uint256 tokenId, address container) external {
        bytes32 key = keccak256(abi.encode(nft, tokenId));
        opened[key] = true;
        accounts[key] = container;
    }

    function isOpened(address nft, uint256 tokenId) external view returns (bool) {
        return opened[keccak256(abi.encode(nft, tokenId))];
    }

    function accountOf(address nft, uint256 tokenId) external view returns (address) {
        return accounts[keccak256(abi.encode(nft, tokenId))];
    }
}

// ──────── Mock SiteRegistry ────────

contract MockSiteRegistry {
    struct FileData {
        uint32 size;
        string contentType;
        bytes32 sha256Hash;
        uint40 updatedAt;
        uint256 chunkCount;
        bytes content;
    }

    mapping(address => string[]) internal _paths;
    mapping(address => mapping(bytes32 => FileData)) internal _files;
    mapping(address => string) public fallbackPath;

    address public opener;

    function setOpener(address o) external { opener = o; }

    function addFile(
        address container,
        string calldata path,
        uint32 size,
        string calldata contentType,
        bytes32 sha256Hash,
        uint40 updatedAt,
        bytes calldata content
    ) external {
        bytes32 key = keccak256(bytes(path));
        bool exists;
        for (uint256 i; i < _paths[container].length; i++) {
            if (keccak256(bytes(_paths[container][i])) == key) { exists = true; break; }
        }
        if (!exists) _paths[container].push(path);
        _files[container][key] = FileData(size, contentType, sha256Hash, updatedAt, content.length > 0 ? 1 : 0, content);
    }

    function clearFiles(address container) external {
        delete _paths[container];
    }

    function setFallbackPath(address container, string calldata path) external {
        fallbackPath[container] = path;
    }

    function pathCount(address container) external view returns (uint256) {
        return _paths[container].length;
    }

    function pathsRange(address container, uint256 start, uint256 end) external view returns (string[] memory) {
        string[] storage all = _paths[container];
        uint256 count = end - start;
        string[] memory result = new string[](count);
        for (uint256 i; i < count; i++) {
            result[i] = all[start + i];
        }
        return result;
    }

    function fileInfo(address container, string calldata path) external view returns (
        uint32 size, string memory contentType, bytes32 sha256Hash, uint40 updatedAt, uint256 chunkCount
    ) {
        FileData storage f = _files[container][keccak256(bytes(path))];
        return (f.size, f.contentType, f.sha256Hash, f.updatedAt, f.chunkCount);
    }

    function read(address container, string calldata path) external view returns (bytes memory) {
        return _files[container][keccak256(bytes(path))].content;
    }

    // Stubs for interface compatibility
    function setOperator(address, address, uint256) external {}
    function operatorOf(address) external pure returns (address) { return address(0); }
    function operatorUntil(address) external pure returns (uint256) { return 0; }
    function operatorSetBy(address) external pure returns (address) { return address(0); }
    function canEdit(address, address) external pure returns (bool) { return false; }
    function isOwner(address, address) external pure returns (bool) { return false; }
    function OPERATOR_TTL_MAX() external pure returns (uint256) { return 2592000; }
}
