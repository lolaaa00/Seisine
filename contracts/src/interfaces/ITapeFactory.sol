// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ITapeFactory {
    function cpuCount() external view returns (uint256);
    function cpuAt(uint256 index) external view returns (address);
    function isCPU(address processor) external view returns (bool);
}
