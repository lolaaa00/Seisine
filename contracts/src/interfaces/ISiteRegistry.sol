// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ISiteRegistry {
    function fileInfo(address container, string calldata path)
        external
        view
        returns (uint32 size, string memory contentType, bytes32 sha256Hash, uint40 updatedAt, uint256 chunkCount);

    function read(address container, string calldata path) external view returns (bytes memory);
    function readRange(address container, string calldata path, uint256 offset, uint256 len)
        external
        view
        returns (bytes memory);

    function pathCount(address container) external view returns (uint256);
    function pathsRange(address container, uint256 from, uint256 n) external view returns (string[] memory);
    function paths(address container) external view returns (string[] memory);
    function fallbackPath(address container) external view returns (string memory);
    function isOpenedContainer(address container) external view returns (bool);

    function putFile(address container, string calldata path, string calldata contentType, bytes32 sha256Hash, bytes calldata data) external;
    function appendChunk(address container, string calldata path, uint256 expectIndex, bytes calldata data) external;
    function removeFile(address container, string calldata path) external;
    function setFallback(address container, string calldata path) external;
    function setOperator(address container, address op, uint256 ttl) external;

    // View functions discovered on-chain
    function operatorOf(address container) external view returns (address);
    function operatorUntil(address container) external view returns (uint256);
    function operatorSetBy(address container) external view returns (address);
    function canEdit(address container, address who) external view returns (bool);
    function isOwner(address container, address who) external view returns (bool);
    function OPERATOR_TTL_MAX() external view returns (uint256);
    function opener() external view returns (address);

    event FileSet(address indexed container, string path, uint32 size, bytes32 sha256Hash, string contentType);
    event FileRemoved(address indexed container, string path);
    event FallbackSet(address indexed container, string path);
    event OperatorSet(address indexed container, address operator, address setBy, uint40 until);
}
