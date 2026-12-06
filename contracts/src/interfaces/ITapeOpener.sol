// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ITapeOpener {
    function accountOf(address circuits, uint256 tokenId) external view returns (address);
    function isOpened(address circuits, uint256 tokenId) external view returns (bool);
}
