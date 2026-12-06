// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";

interface ITapeProcessor is IERC721 {
    function name() external view returns (string memory);
}
