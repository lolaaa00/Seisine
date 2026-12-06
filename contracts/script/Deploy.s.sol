// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {Seisin} from "../src/Seisin.sol";

contract DeployScript is Script {
    function run() external {
        address usdc = vm.envAddress("USDC_ADDRESS");
        address factory = vm.envAddress("TAPE_FACTORY");
        address opener = vm.envAddress("TAPE_OPENER");
        address registry = vm.envAddress("SITE_REGISTRY");
        address treasury = vm.envAddress("TREASURY");
        uint256 feeBps = vm.envUint("FEE_BPS");
        uint128 minPrice = uint128(vm.envUint("MIN_PRICE"));
        uint128 maxPrice = uint128(vm.envUint("MAX_PRICE"));
        bool custody = vm.envBool("CUSTODY_MODE");
        uint8 integrity = uint8(vm.envUint("INTEGRITY_MODE"));
        bool listingSorted = vm.envBool("LISTING_SORTED");
        uint256 maxFiles = vm.envUint("MAX_FILES");
        uint256 maxContentBytes = vm.envUint("MAX_CONTENT_BYTES");

        console2.log("=== Seisin Deployment ===");
        console2.log("USDC:", usdc);
        console2.log("Factory:", factory);
        console2.log("Opener:", opener);
        console2.log("Registry:", registry);
        console2.log("Treasury:", treasury);
        console2.log("Fee BPS:", feeBps);
        console2.log("Min Price:", minPrice);
        console2.log("Max Price:", maxPrice);
        console2.log("Custody:", custody);
        console2.log("Integrity:", integrity);
        console2.log("Listing Sorted:", listingSorted);
        console2.log("Max Files:", maxFiles);

        vm.startBroadcast();

        Seisin seisin = new Seisin(
            usdc,
            factory,
            opener,
            registry,
            treasury,
            feeBps,
            minPrice,
            maxPrice,
            custody,
            integrity,
            listingSorted,
            maxFiles,
            maxContentBytes
        );

        vm.stopBroadcast();

        console2.log("Seisin deployed at:", address(seisin));
    }
}
