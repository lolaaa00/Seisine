// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import {ISiteRegistry} from "./interfaces/ISiteRegistry.sol";
import {ITapeOpener} from "./interfaces/ITapeOpener.sol";
import {ITapeFactory} from "./interfaces/ITapeFactory.sol";

/// @title Seisin - Verified website handover on X Layer and TapeOut DeWEB
/// @notice Atomic settlement of a TapeOut circuit NFT for USDC. No admin, no upgrades.
contract Seisin is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ──────────────────── Types ────────────────────

    enum State { None, Opened, Funded, Submitted, Correcting, Disputed, Settled, Cancelled }
    enum Reason {
        None, SellerCancelled, FundExpired, SubmitExpired, BuyerDeclined,
        ReviewExpired, CorrectionExpired, ReviewerRefund, DisputeExpired,
        BuyerAccepted, ReviewerReleased
    }
    enum Outcome { Release, Refund }

    struct DealCore {
        address seller;
        address buyer;
        address reviewer;
        address nft;
        uint256 tokenId;
        address container;
    }

    struct DealConfig {
        uint128 price;
        address sellerPayout;
        address buyerRefund;
        address buyerReceiver;
        uint32 fundWindow;
        uint32 submitWindow;
        uint32 reviewWindow;
        uint32 correctionWindow;
        uint32 disputeWindow;
    }

    struct DealState {
        State state;
        Reason reason;
        uint8 round;
        uint8 corrections;
    }

    struct DealTimestamps {
        uint40 openedAt;
        uint40 fundBy;
        uint40 submitBy;
        uint40 reviewBy;
        uint40 correctionBy;
        uint40 disputeBy;
    }

    struct DealFingerprints {
        bytes32 submitted;
        bytes32 settled;
    }

    struct OpenParams {
        address nft;
        uint256 tokenId;
        address buyer;
        address reviewer;
        uint128 price;
        address sellerPayout;
        address buyerRefund;
        address buyerReceiver;
    }

    struct OpenWindows {
        uint32 fundWindow;
        uint32 submitWindow;
        uint32 reviewWindow;
        uint32 correctionWindow;
        uint32 disputeWindow;
    }

    // ──────────────────── Immutables ────────────────────

    IERC20 public immutable USDC;
    ITapeFactory public immutable FACTORY;
    ITapeOpener public immutable OPENER;
    ISiteRegistry public immutable REGISTRY;
    address public immutable TREASURY;
    uint256 public immutable FEE_BPS;
    uint128 public immutable MIN_PRICE;
    uint128 public immutable MAX_PRICE;
    bool public immutable CUSTODY;
    uint8 public immutable INTEGRITY;
    bool public immutable LISTING_SORTED;
    uint256 public immutable MAX_FILES;
    uint256 public immutable MAX_CONTENT_BYTES;

    // ──────────────────── Constants ────────────────────

    uint32 public constant MIN_WINDOW = 10 minutes;
    uint32 public constant MAX_WINDOW = 30 days;
    uint32 public constant GRACE = 1 days;
    uint8 public constant MAX_CORRECTIONS = 2;
    uint256 public constant MAX_NOTE_BYTES = 1000;
    string public constant MANIFEST_PATH = "/.seisin/manifest.json";
    bytes32 public constant LEAF_TAG = keccak256("seisin.leaf.v1");
    bytes32 public constant FP_TAG = keccak256("seisin.fingerprint.v1");

    // ──────────────────── State ────────────────────

    mapping(uint256 => DealCore) internal _core;
    mapping(uint256 => DealConfig) internal _config;
    mapping(uint256 => DealState) internal _state;
    mapping(uint256 => DealTimestamps) internal _ts;
    mapping(uint256 => DealFingerprints) internal _fp;
    uint256 public nextId = 1;
    mapping(address => mapping(uint256 => uint256)) public activeDealOf;
    mapping(address => uint256[]) internal _dealsBySeller;
    mapping(address => uint256[]) internal _dealsByBuyer;
    mapping(address => uint256[]) internal _dealsByReviewer;

    // ──────────────────── Events ────────────────────

    event Deployed(
        address usdc, address factory, address opener, address registry,
        address treasury, uint256 feeBps, bool custody, uint8 integrity
    );
    event DeployedConfig(bool listingSorted, uint256 maxFiles, uint128 minPrice, uint128 maxPrice);
    event DealOpened(
        uint256 indexed id, address indexed seller, address indexed buyer,
        address reviewer, address nft, uint256 tokenId, address container,
        uint128 price, bytes scope
    );
    event DealWindows(
        uint256 indexed id, uint32 fundWindow, uint32 submitWindow, uint32 reviewWindow,
        uint32 correctionWindow, uint32 disputeWindow,
        address sellerPayout, address buyerRefund, address buyerReceiver
    );
    event DealFunded(uint256 indexed id, uint128 price, uint40 submitBy);
    event DealSubmitted(uint256 indexed id, uint8 round, bytes32 fingerprint, uint256 fileCount, uint40 reviewBy, bytes note);
    event ChangesRequested(uint256 indexed id, uint8 round, bytes note, uint40 correctionBy);
    event DealSettled(
        uint256 indexed id, Reason reason, uint8 round, bytes32 fingerprint,
        address receiver, address sellerPayout, uint128 netToSeller, uint128 fee
    );
    event DisputeOpened(uint256 indexed id, address by, uint8 round, bytes note);
    event DisputeResolved(uint256 indexed id, Outcome outcome, bytes note);
    event DealCancelled(uint256 indexed id, Reason reason, address by);
    event PayoutChanged(uint256 indexed id, bytes32 kind, address oldAddr, address newAddr);

    // ──────────────────── Errors ────────────────────

    error BadState();
    error NotSeller();
    error NotBuyer();
    error NotReviewer();
    error NotParty();
    error TooEarly();
    error TooLate();
    error BadRound();
    error BadFingerprint();
    error BadWindow();
    error BadPrice();
    error BadAddress();
    error NotCircuit();
    error NotOpened();
    error NotHolder();
    error NotApproved();
    error ActiveDealExists();
    error ContainerMismatch();
    error FundingShortfall();
    error NoManifest();
    error TooManyFiles();
    error FileTooLarge();
    error ContentHashMismatch();
    error PermitFailed();
    error NoteTooLong();
    error CorrectionsExhausted();
    error NftNotInCustody();
    error TransferFailed();

    // ──────────────────── Constructor ────────────────────

    constructor(
        address usdc_,
        address factory_,
        address opener_,
        address registry_,
        address treasury_,
        uint256 feeBps_,
        uint128 minPrice_,
        uint128 maxPrice_,
        bool custody_,
        uint8 integrity_,
        bool listingSorted_,
        uint256 maxFiles_,
        uint256 maxContentBytes_
    ) {
        require(usdc_ != address(0) && usdc_.code.length > 0);
        require(factory_ != address(0) && factory_.code.length > 0);
        require(opener_ != address(0) && opener_.code.length > 0);
        require(registry_ != address(0) && registry_.code.length > 0);
        require(feeBps_ <= 300);
        if (feeBps_ > 0) require(treasury_ != address(0));
        require(minPrice_ > 0 && minPrice_ <= maxPrice_);
        require(maxFiles_ >= 1 && maxFiles_ <= 40);

        USDC = IERC20(usdc_);
        FACTORY = ITapeFactory(factory_);
        OPENER = ITapeOpener(opener_);
        REGISTRY = ISiteRegistry(registry_);
        TREASURY = treasury_;
        FEE_BPS = feeBps_;
        MIN_PRICE = minPrice_;
        MAX_PRICE = maxPrice_;
        CUSTODY = custody_;
        INTEGRITY = integrity_;
        LISTING_SORTED = listingSorted_;
        MAX_FILES = maxFiles_;
        MAX_CONTENT_BYTES = maxContentBytes_;

        emit Deployed(usdc_, factory_, opener_, registry_, treasury_, feeBps_, custody_, integrity_);
        emit DeployedConfig(listingSorted_, maxFiles_, minPrice_, maxPrice_);
    }

    // ──────────────────── External: Deal lifecycle ────────────────────

    /// @notice Seller opens a new deal
    function open(OpenParams calldata p, OpenWindows calldata w, bytes calldata scope) external returns (uint256 id) {
        _validateOpenParams(p, w, scope);
        address container = _validateAsset(p.nft, p.tokenId);

        address sellerPayout = p.sellerPayout == address(0) ? msg.sender : p.sellerPayout;
        address buyerRefund = p.buyerRefund == address(0) ? p.buyer : p.buyerRefund;
        address buyerReceiver = p.buyerReceiver == address(0) ? p.buyer : p.buyerReceiver;
        _requireSafeAddr(sellerPayout);
        _requireSafeAddr(buyerRefund);
        _requireSafeAddr(buyerReceiver);

        id = nextId++;

        _core[id] = DealCore(msg.sender, p.buyer, p.reviewer, p.nft, p.tokenId, container);
        _config[id] = DealConfig(p.price, sellerPayout, buyerRefund, buyerReceiver,
            w.fundWindow, w.submitWindow, w.reviewWindow, w.correctionWindow, w.disputeWindow);
        _state[id].state = State.Opened;
        _ts[id].openedAt = uint40(block.timestamp);
        _ts[id].fundBy = uint40(block.timestamp + w.fundWindow);

        activeDealOf[p.nft][p.tokenId] = id;
        _dealsBySeller[msg.sender].push(id);
        _dealsByBuyer[p.buyer].push(id);
        _dealsByReviewer[p.reviewer].push(id);

        emit DealOpened(id, msg.sender, p.buyer, p.reviewer, p.nft, p.tokenId, container, p.price, scope);
        emit DealWindows(id, w.fundWindow, w.submitWindow, w.reviewWindow,
            w.correctionWindow, w.disputeWindow, sellerPayout, buyerRefund, buyerReceiver);
    }

    /// @notice Buyer funds the deal with USDC
    function fund(uint256 id) external nonReentrant {
        if (_state[id].state != State.Opened) revert BadState();
        if (msg.sender != _core[id].buyer) revert NotBuyer();
        if (block.timestamp > _ts[id].fundBy) revert TooLate();

        _state[id].state = State.Funded;
        _ts[id].submitBy = uint40(block.timestamp + _config[id].submitWindow);

        _pullUSDC(id);
        emit DealFunded(id, _config[id].price, _ts[id].submitBy);
    }

    /// @notice Buyer funds the deal using EIP-2612 permit
    function fundWithPermit(uint256 id, uint256 deadline, uint8 v, bytes32 r, bytes32 s) external nonReentrant {
        if (_state[id].state != State.Opened) revert BadState();
        if (msg.sender != _core[id].buyer) revert NotBuyer();
        if (block.timestamp > _ts[id].fundBy) revert TooLate();

        address buyer = _core[id].buyer;
        uint128 price = _config[id].price;
        try IERC20Permit(address(USDC)).permit(buyer, address(this), price, deadline, v, r, s) {} catch {}
        if (USDC.allowance(buyer, address(this)) < price) revert PermitFailed();

        _state[id].state = State.Funded;
        _ts[id].submitBy = uint40(block.timestamp + _config[id].submitWindow);

        _pullUSDC(id);
        emit DealFunded(id, price, _ts[id].submitBy);
    }

    /// @notice Seller submits the site for review (pulls NFT into custody)
    function submit(uint256 id, bytes calldata note) external nonReentrant {
        DealCore storage c = _core[id];
        if (msg.sender != c.seller) revert NotSeller();
        if (note.length > MAX_NOTE_BYTES) revert NoteTooLong();

        State st = _state[id].state;
        if (st == State.Funded) {
            if (block.timestamp > _ts[id].submitBy) revert BadState();
        } else if (st == State.Correcting) {
            if (block.timestamp > _ts[id].correctionBy) revert BadState();
        } else {
            revert BadState();
        }

        if (OPENER.accountOf(c.nft, c.tokenId) != c.container) revert ContainerMismatch();
        if (IERC721(c.nft).ownerOf(c.tokenId) != c.seller) revert NotHolder();

        (bytes32 fp, uint256 fileCount) = computeFingerprint(c.container);

        _state[id].round += 1;
        _fp[id].submitted = fp;
        _state[id].state = State.Submitted;
        _ts[id].reviewBy = uint40(block.timestamp + _config[id].reviewWindow);

        _takeCustody(c);
        emit DealSubmitted(id, _state[id].round, fp, fileCount, _ts[id].reviewBy, note);
    }

    /// @notice Buyer accepts the submitted version - triggers atomic settlement
    function accept(uint256 id, uint8 round, bytes32 fingerprint) external nonReentrant {
        if (msg.sender != _core[id].buyer) revert NotBuyer();
        if (_state[id].state != State.Submitted) revert BadState();
        if (block.timestamp > _ts[id].reviewBy + GRACE) revert TooLate();
        if (round != _state[id].round) revert BadRound();
        if (fingerprint != _fp[id].submitted) revert BadFingerprint();

        _settle(id, Reason.BuyerAccepted);
    }

    /// @notice Buyer requests changes (returns NFT to seller)
    function requestChanges(uint256 id, uint8 round, bytes calldata note) external nonReentrant {
        if (msg.sender != _core[id].buyer) revert NotBuyer();
        if (_state[id].state != State.Submitted) revert BadState();
        if (block.timestamp > _ts[id].reviewBy) revert TooLate();
        if (round != _state[id].round) revert BadRound();
        if (_state[id].corrections >= MAX_CORRECTIONS) revert CorrectionsExhausted();
        if (note.length > MAX_NOTE_BYTES) revert NoteTooLong();

        _state[id].corrections += 1;
        _state[id].state = State.Correcting;
        _ts[id].correctionBy = uint40(block.timestamp + _config[id].correctionWindow);

        _returnCustody(id);
        emit ChangesRequested(id, round, note, _ts[id].correctionBy);
    }

    /// @notice Buyer declines - refunds buyer, returns NFT to seller
    function decline(uint256 id, uint8 round, bytes calldata note) external nonReentrant {
        if (msg.sender != _core[id].buyer) revert NotBuyer();
        if (_state[id].state != State.Submitted) revert BadState();
        if (block.timestamp > _ts[id].reviewBy + GRACE) revert TooLate();
        if (round != _state[id].round) revert BadRound();
        if (note.length > MAX_NOTE_BYTES) revert NoteTooLong();

        _unwind(id, Reason.BuyerDeclined);
    }

    /// @notice Buyer or seller opens a dispute
    function openDispute(uint256 id, uint8 round, bytes calldata note) external nonReentrant {
        if (_state[id].state != State.Submitted) revert BadState();
        if (round != _state[id].round) revert BadRound();
        if (note.length > MAX_NOTE_BYTES) revert NoteTooLong();

        if (msg.sender == _core[id].buyer) {
            if (block.timestamp > _ts[id].reviewBy + GRACE) revert TooLate();
        } else if (msg.sender == _core[id].seller) {
            if (block.timestamp <= _ts[id].reviewBy) revert TooEarly();
        } else {
            revert NotParty();
        }

        _state[id].state = State.Disputed;
        _ts[id].disputeBy = uint40(block.timestamp + _config[id].disputeWindow);

        emit DisputeOpened(id, msg.sender, round, note);
    }

    /// @notice Reviewer resolves a dispute
    function resolve(uint256 id, uint8 round, Outcome outcome, bytes calldata note) external nonReentrant {
        if (msg.sender != _core[id].reviewer) revert NotReviewer();
        if (_state[id].state != State.Disputed) revert BadState();
        if (block.timestamp > _ts[id].disputeBy) revert TooLate();
        if (round != _state[id].round) revert BadRound();
        if (note.length > MAX_NOTE_BYTES) revert NoteTooLong();

        emit DisputeResolved(id, outcome, note);

        if (outcome == Outcome.Release) {
            _settle(id, Reason.ReviewerReleased);
        } else {
            _unwind(id, Reason.ReviewerRefund);
        }
    }

    /// @notice Seller cancels (refunds buyer if funded)
    function cancel(uint256 id) external nonReentrant {
        if (msg.sender != _core[id].seller) revert NotSeller();
        State st = _state[id].state;
        if (st != State.Opened && st != State.Funded && st != State.Correcting) revert BadState();
        _unwind(id, Reason.SellerCancelled);
    }

    /// @notice Anyone can expire a deal past its deadline
    function expire(uint256 id) external nonReentrant {
        State st = _state[id].state;
        if (st == State.Opened) {
            if (block.timestamp <= _ts[id].fundBy) revert TooEarly();
            _unwind(id, Reason.FundExpired);
        } else if (st == State.Funded) {
            if (block.timestamp <= _ts[id].submitBy) revert TooEarly();
            _unwind(id, Reason.SubmitExpired);
        } else if (st == State.Submitted) {
            if (block.timestamp <= _ts[id].reviewBy + GRACE) revert TooEarly();
            _unwind(id, Reason.ReviewExpired);
        } else if (st == State.Correcting) {
            if (block.timestamp <= _ts[id].correctionBy) revert TooEarly();
            _unwind(id, Reason.CorrectionExpired);
        } else if (st == State.Disputed) {
            if (block.timestamp <= _ts[id].disputeBy) revert TooEarly();
            _unwind(id, Reason.DisputeExpired);
        } else {
            revert BadState();
        }
    }

    // ──────────────────── Address setters ────────────────────

    function setSellerPayout(uint256 id, address addr) external {
        if (msg.sender != _core[id].seller) revert NotSeller();
        _requireActive(id);
        _requireSafeAddr(addr);
        address old = _config[id].sellerPayout;
        _config[id].sellerPayout = addr;
        emit PayoutChanged(id, "sellerPayout", old, addr);
    }

    function setBuyerRefund(uint256 id, address addr) external {
        if (msg.sender != _core[id].buyer) revert NotBuyer();
        _requireActive(id);
        _requireSafeAddr(addr);
        address old = _config[id].buyerRefund;
        _config[id].buyerRefund = addr;
        emit PayoutChanged(id, "buyerRefund", old, addr);
    }

    function setBuyerReceiver(uint256 id, address addr) external {
        if (msg.sender != _core[id].buyer) revert NotBuyer();
        _requireActive(id);
        _requireSafeAddr(addr);
        address old = _config[id].buyerReceiver;
        _config[id].buyerReceiver = addr;
        emit PayoutChanged(id, "buyerReceiver", old, addr);
    }

    // ──────────────────── Views ────────────────────

    function getDealCore(uint256 id) external view returns (DealCore memory) {
        return _core[id];
    }

    function getDealConfig(uint256 id) external view returns (DealConfig memory) {
        return _config[id];
    }

    function getDealState(uint256 id) external view returns (DealState memory) {
        return _state[id];
    }

    function getDealTimestamps(uint256 id) external view returns (DealTimestamps memory) {
        return _ts[id];
    }

    function getDealFingerprints(uint256 id) external view returns (DealFingerprints memory) {
        return _fp[id];
    }

    function dealCount(address addr, uint8 role) external view returns (uint256) {
        if (role == 0) return _dealsBySeller[addr].length;
        if (role == 1) return _dealsByBuyer[addr].length;
        if (role == 2) return _dealsByReviewer[addr].length;
        return 0;
    }

    function dealsOf(address addr, uint8 role, uint256 offset, uint256 limit) external view returns (uint256[] memory) {
        uint256[] storage arr;
        if (role == 0) arr = _dealsBySeller[addr];
        else if (role == 1) arr = _dealsByBuyer[addr];
        else if (role == 2) arr = _dealsByReviewer[addr];
        else return new uint256[](0);

        uint256 len = arr.length;
        if (offset >= len) return new uint256[](0);
        uint256 count = len - offset;
        if (count > limit) count = limit;
        uint256[] memory result = new uint256[](count);
        for (uint256 i; i < count; i++) {
            result[i] = arr[offset + i];
        }
        return result;
    }

    function quoteFee(uint128 price) external view returns (uint128) {
        return uint128(uint256(price) * FEE_BPS / 10_000);
    }

    /// @notice Compute the site fingerprint from live registry state
    function computeFingerprint(address container) public view returns (bytes32 fp, uint256 fileCount) {
        uint256 n = REGISTRY.pathCount(container);
        if (n == 0) revert NoManifest();
        if (n > MAX_FILES) revert TooManyFiles();

        string[] memory allPaths = REGISTRY.pathsRange(container, 0, n);
        bytes32[] memory leaves = new bytes32[](n);
        bytes32[] memory pathHashes = new bytes32[](n);
        bool manifestFound;

        for (uint256 i; i < n; i++) {
            (leaves[i], pathHashes[i], manifestFound) = _computeLeaf(container, allPaths[i], manifestFound);
        }

        if (!manifestFound) revert NoManifest();
        if (LISTING_SORTED) _sortByPathHash(leaves, pathHashes, n);

        bytes32 leavesHash = _hashLeaves(leaves, n);
        string memory fb = REGISTRY.fallbackPath(container);

        fp = keccak256(abi.encode(
            FP_TAG, block.chainid, address(REGISTRY), container, n, keccak256(bytes(fb)), leavesHash, INTEGRITY
        ));
        fileCount = n;
    }

    // ──────────────────── Internal helpers ────────────────────

    function _validateOpenParams(OpenParams calldata p, OpenWindows calldata w, bytes calldata scope) internal view {
        if (p.buyer == address(0) || p.buyer == msg.sender) revert BadAddress();
        if (p.reviewer == address(0) || p.reviewer == msg.sender || p.reviewer == p.buyer || p.reviewer == address(this)) revert BadAddress();
        if (p.price < MIN_PRICE || p.price > MAX_PRICE) revert BadPrice();
        _requireWindow(w.fundWindow);
        _requireWindow(w.submitWindow);
        _requireWindow(w.reviewWindow);
        _requireWindow(w.correctionWindow);
        _requireWindow(w.disputeWindow);
        if (scope.length > MAX_NOTE_BYTES) revert NoteTooLong();
    }

    function _validateAsset(address nft, uint256 tokenId) internal view returns (address container) {
        if (!FACTORY.isCPU(nft)) revert NotCircuit();
        if (IERC721(nft).ownerOf(tokenId) != msg.sender) revert NotHolder();
        if (!OPENER.isOpened(nft, tokenId)) revert NotOpened();
        container = OPENER.accountOf(nft, tokenId);
        if (container == address(0)) revert BadAddress();
        if (activeDealOf[nft][tokenId] != 0) revert ActiveDealExists();
    }

    function _pullUSDC(uint256 id) internal {
        uint128 price = _config[id].price;
        address buyer = _core[id].buyer;
        uint256 bal = USDC.balanceOf(address(this));
        USDC.safeTransferFrom(buyer, address(this), price);
        if (USDC.balanceOf(address(this)) - bal != price) revert FundingShortfall();
    }

    function _takeCustody(DealCore storage c) internal {
        if (CUSTODY) {
            IERC721(c.nft).transferFrom(c.seller, address(this), c.tokenId);
            if (IERC721(c.nft).ownerOf(c.tokenId) != address(this)) revert TransferFailed();
        } else {
            if (IERC721(c.nft).getApproved(c.tokenId) != address(this)
                && !IERC721(c.nft).isApprovedForAll(c.seller, address(this))) revert NotApproved();
        }
    }

    function _returnCustody(uint256 id) internal {
        DealCore storage c = _core[id];
        if (CUSTODY) {
            IERC721(c.nft).transferFrom(address(this), c.seller, c.tokenId);
            if (IERC721(c.nft).ownerOf(c.tokenId) != c.seller) revert TransferFailed();
        }
    }

    function _requireActive(uint256 id) internal view {
        State st = _state[id].state;
        if (st == State.Settled || st == State.Cancelled || st == State.None) revert BadState();
    }

    function _settle(uint256 id, Reason reason) internal {
        DealCore storage c = _core[id];
        DealConfig storage cfg = _config[id];

        if (OPENER.accountOf(c.nft, c.tokenId) != c.container) revert ContainerMismatch();

        (bytes32 live,) = computeFingerprint(c.container);
        if (live != _fp[id].submitted) revert BadFingerprint();

        _verifyNftForSettle(c);

        uint128 fee = uint128(uint256(cfg.price) * FEE_BPS / 10_000);
        uint128 net = cfg.price - fee;

        _state[id].state = State.Settled;
        _state[id].reason = reason;
        _fp[id].settled = live;
        activeDealOf[c.nft][c.tokenId] = 0;

        address nftFrom = CUSTODY ? address(this) : c.seller;
        IERC721(c.nft).transferFrom(nftFrom, cfg.buyerReceiver, c.tokenId);
        if (IERC721(c.nft).ownerOf(c.tokenId) != cfg.buyerReceiver) revert TransferFailed();

        USDC.safeTransfer(cfg.sellerPayout, net);
        if (fee > 0) USDC.safeTransfer(TREASURY, fee);

        emit DealSettled(id, reason, _state[id].round, live, cfg.buyerReceiver, cfg.sellerPayout, net, fee);
    }

    function _verifyNftForSettle(DealCore storage c) internal view {
        if (CUSTODY) {
            if (IERC721(c.nft).ownerOf(c.tokenId) != address(this)) revert NftNotInCustody();
        } else {
            if (IERC721(c.nft).ownerOf(c.tokenId) != c.seller) revert NotHolder();
            if (IERC721(c.nft).getApproved(c.tokenId) != address(this)
                && !IERC721(c.nft).isApprovedForAll(c.seller, address(this))) revert NotApproved();
        }
    }

    function _unwind(uint256 id, Reason reason) internal {
        DealCore storage c = _core[id];
        State prevState = _state[id].state;

        _state[id].state = State.Cancelled;
        _state[id].reason = reason;
        activeDealOf[c.nft][c.tokenId] = 0;

        if (CUSTODY && IERC721(c.nft).ownerOf(c.tokenId) == address(this)) {
            IERC721(c.nft).transferFrom(address(this), c.seller, c.tokenId);
        }

        if (prevState == State.Funded || prevState == State.Submitted
            || prevState == State.Correcting || prevState == State.Disputed) {
            USDC.safeTransfer(_config[id].buyerRefund, _config[id].price);
        }

        emit DealCancelled(id, reason, msg.sender);
    }

    function _computeLeaf(
        address container,
        string memory path,
        bool prevManifestFound
    ) internal view returns (bytes32 leaf, bytes32 pathHash, bool manifestFound) {
        pathHash = keccak256(bytes(path));
        manifestFound = prevManifestFound || (pathHash == keccak256(bytes(MANIFEST_PATH)));

        (uint32 size, string memory contentType, bytes32 sha256Hash, uint40 updatedAt, uint256 chunkCount) =
            REGISTRY.fileInfo(container, path);
        if (chunkCount == 0) revert NoManifest();

        if (INTEGRITY == 1) {
            leaf = _contentLeaf(container, path, pathHash, size, contentType, sha256Hash, updatedAt, chunkCount);
        } else {
            leaf = keccak256(abi.encode(LEAF_TAG, pathHash, size, keccak256(bytes(contentType)), sha256Hash, updatedAt, chunkCount));
        }
    }

    function _contentLeaf(
        address container, string memory path, bytes32 pathHash,
        uint32 size, string memory contentType, bytes32 sha256Hash, uint40 updatedAt, uint256 chunkCount
    ) internal view returns (bytes32) {
        if (size > MAX_CONTENT_BYTES) revert FileTooLarge();
        bytes memory fileBytes = REGISTRY.read(container, path);
        bytes32 contentHash = keccak256(fileBytes);
        (bool ok, bytes memory ret) = address(0x02).staticcall(fileBytes);
        if (!ok || ret.length != 32) revert ContentHashMismatch();
        bytes32 actualSha;
        assembly { actualSha := mload(add(ret, 32)) }
        if (sha256Hash != bytes32(0) && actualSha != sha256Hash) revert ContentHashMismatch();
        return keccak256(abi.encode(LEAF_TAG, pathHash, size, keccak256(bytes(contentType)), sha256Hash, updatedAt, chunkCount, contentHash));
    }

    function _sortByPathHash(bytes32[] memory leaves, bytes32[] memory pathHashes, uint256 n) internal pure {
        for (uint256 i = 1; i < n; i++) {
            bytes32 key = leaves[i];
            bytes32 keyHash = pathHashes[i];
            uint256 j = i;
            while (j > 0 && pathHashes[j - 1] > keyHash) {
                leaves[j] = leaves[j - 1];
                pathHashes[j] = pathHashes[j - 1];
                j--;
            }
            leaves[j] = key;
            pathHashes[j] = keyHash;
        }
    }

    function _hashLeaves(bytes32[] memory leaves, uint256 n) internal pure returns (bytes32) {
        bytes memory packed;
        for (uint256 i; i < n; i++) {
            packed = abi.encodePacked(packed, leaves[i]);
        }
        return keccak256(packed);
    }

    function _requireWindow(uint32 w) internal pure {
        if (w < MIN_WINDOW || w > MAX_WINDOW) revert BadWindow();
    }

    function _requireSafeAddr(address addr) internal view {
        if (addr == address(0) || addr == address(this)) revert BadAddress();
    }
}
