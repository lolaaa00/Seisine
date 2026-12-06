// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../utils/SeisinTestBase.sol";

contract SeisinOpenTest is SeisinTestBase {

    function test_open_success() public {
        uint256 id = _openDeal();
        assertEq(id, 1);

        Seisin.DealCore memory c = seisin.getDealCore(id);
        assertEq(c.seller, seller);
        assertEq(c.buyer, buyer);
        assertEq(c.reviewer, reviewer);
        assertEq(c.nft, address(processor));
        assertEq(c.tokenId, TOKEN_ID);
        assertEq(c.container, container);

        Seisin.DealConfig memory cfg = seisin.getDealConfig(id);
        assertEq(cfg.price, PRICE);
        assertEq(cfg.sellerPayout, seller); // defaults to seller
        assertEq(cfg.buyerRefund, buyer);
        assertEq(cfg.buyerReceiver, buyer);

        Seisin.DealState memory st = seisin.getDealState(id);
        assertEq(uint8(st.state), uint8(Seisin.State.Opened));

        assertEq(seisin.activeDealOf(address(processor), TOKEN_ID), id);
        assertEq(seisin.nextId(), 2);
    }

    function test_open_reverts_buyerIsZero() public {
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        p.buyer = address(0);
        vm.prank(seller);
        vm.expectRevert(Seisin.BadAddress.selector);
        seisin.open(p, w, "");
    }

    function test_open_reverts_buyerIsSeller() public {
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        p.buyer = seller;
        vm.prank(seller);
        vm.expectRevert(Seisin.BadAddress.selector);
        seisin.open(p, w, "");
    }

    function test_open_reverts_reviewerIsBuyer() public {
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        p.reviewer = buyer;
        vm.prank(seller);
        vm.expectRevert(Seisin.BadAddress.selector);
        seisin.open(p, w, "");
    }

    function test_open_reverts_priceBelowMin() public {
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        p.price = 0;
        vm.prank(seller);
        vm.expectRevert(Seisin.BadPrice.selector);
        seisin.open(p, w, "");
    }

    function test_open_reverts_priceAboveMax() public {
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        p.price = MAX_PRICE + 1;
        vm.prank(seller);
        vm.expectRevert(Seisin.BadPrice.selector);
        seisin.open(p, w, "");
    }

    function test_open_reverts_windowTooSmall() public {
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        w.fundWindow = 1 minutes;
        vm.prank(seller);
        vm.expectRevert(Seisin.BadWindow.selector);
        seisin.open(p, w, "");
    }

    function test_open_reverts_notCircuit() public {
        MockProcessor otherNft = new MockProcessor();
        otherNft.mintId(seller, 1);
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        p.nft = address(otherNft);
        vm.prank(seller);
        vm.expectRevert(Seisin.NotCircuit.selector);
        seisin.open(p, w, "");
    }

    function test_open_reverts_notHolder() public {
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        // Transfer NFT away from seller
        vm.prank(seller);
        processor.transferFrom(seller, makeAddr("someone"), TOKEN_ID);
        vm.prank(seller);
        vm.expectRevert(Seisin.NotHolder.selector);
        seisin.open(p, w, "");
    }

    function test_open_reverts_activeDealExists() public {
        _openDeal();
        // Try to open a second deal on same token
        vm.prank(seller);
        processor.approve(address(seisin), TOKEN_ID);
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        vm.prank(seller);
        vm.expectRevert(Seisin.ActiveDealExists.selector);
        seisin.open(p, w, "");
    }

    function test_open_reverts_scopeTooLong() public {
        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        bytes memory longScope = new bytes(1001);
        vm.prank(seller);
        vm.expectRevert(Seisin.NoteTooLong.selector);
        seisin.open(p, w, longScope);
    }
}

contract SeisinFundTest is SeisinTestBase {

    function test_fund_success() public {
        uint256 id = _openDeal();
        uint256 buyerBefore = usdc.balanceOf(buyer);

        vm.prank(buyer);
        seisin.fund(id);

        Seisin.DealState memory st = seisin.getDealState(id);
        assertEq(uint8(st.state), uint8(Seisin.State.Funded));
        assertEq(usdc.balanceOf(address(seisin)), PRICE);
        assertEq(usdc.balanceOf(buyer), buyerBefore - PRICE);
    }

    function test_fund_reverts_notBuyer() public {
        uint256 id = _openDeal();
        vm.prank(seller);
        vm.expectRevert(Seisin.NotBuyer.selector);
        seisin.fund(id);
    }

    function test_fund_reverts_wrongState() public {
        uint256 id = _openAndFund();
        vm.prank(buyer);
        vm.expectRevert(Seisin.BadState.selector);
        seisin.fund(id);
    }

    function test_fund_reverts_afterFundBy() public {
        uint256 id = _openDeal();
        vm.warp(block.timestamp + WINDOW + 1);
        vm.prank(buyer);
        vm.expectRevert(Seisin.TooLate.selector);
        seisin.fund(id);
    }

    function test_fund_reverts_feeOnTransfer() public {
        uint256 id = _openDeal();
        usdc.setFeeOnTransfer(true);
        vm.prank(buyer);
        vm.expectRevert(Seisin.FundingShortfall.selector);
        seisin.fund(id);
    }

    function test_fundWithPermit_success() public {
        uint256 id = _openDeal();
        // Revoke existing approval to test permit path
        vm.prank(buyer);
        usdc.approve(address(seisin), 0);

        vm.prank(buyer);
        seisin.fundWithPermit(id, block.timestamp + 1 hours, 0, bytes32(0), bytes32(0));

        Seisin.DealState memory st = seisin.getDealState(id);
        assertEq(uint8(st.state), uint8(Seisin.State.Funded));
    }
}

contract SeisinSubmitTest is SeisinTestBase {

    function test_submit_success() public {
        uint256 id = _openAndFund();

        vm.prank(seller);
        seisin.submit(id, "ready for review");

        Seisin.DealState memory st = seisin.getDealState(id);
        assertEq(uint8(st.state), uint8(Seisin.State.Submitted));
        assertEq(st.round, 1);

        // NFT should be in custody
        assertEq(processor.ownerOf(TOKEN_ID), address(seisin));

        // Fingerprint should be set
        Seisin.DealFingerprints memory fp = seisin.getDealFingerprints(id);
        assertTrue(fp.submitted != bytes32(0));
    }

    function test_submit_reverts_notSeller() public {
        uint256 id = _openAndFund();
        vm.prank(buyer);
        vm.expectRevert(Seisin.NotSeller.selector);
        seisin.submit(id, "");
    }

    function test_submit_reverts_wrongState() public {
        uint256 id = _openDeal();
        vm.prank(seller);
        vm.expectRevert(Seisin.BadState.selector);
        seisin.submit(id, "");
    }

    function test_submit_reverts_afterSubmitBy() public {
        uint256 id = _openAndFund();
        vm.warp(block.timestamp + WINDOW + 1);
        vm.prank(seller);
        vm.expectRevert(Seisin.BadState.selector);
        seisin.submit(id, "");
    }

    function test_submit_reverts_notHolder() public {
        uint256 id = _openAndFund();
        // Transfer NFT away
        vm.prank(seller);
        processor.transferFrom(seller, makeAddr("thief"), TOKEN_ID);
        vm.prank(seller);
        vm.expectRevert(Seisin.NotHolder.selector);
        seisin.submit(id, "");
    }

    function test_submit_reverts_noteTooLong() public {
        uint256 id = _openAndFund();
        bytes memory longNote = new bytes(1001);
        vm.prank(seller);
        vm.expectRevert(Seisin.NoteTooLong.selector);
        seisin.submit(id, longNote);
    }
}

contract SeisinAcceptTest is SeisinTestBase {

    function test_accept_success() public {
        uint256 id = _openFundSubmit();
        Seisin.DealFingerprints memory fp = seisin.getDealFingerprints(id);

        uint256 sellerBefore = usdc.balanceOf(seller);
        uint256 treasuryBefore = usdc.balanceOf(treasury);

        vm.prank(buyer);
        seisin.accept(id, 1, fp.submitted);

        Seisin.DealState memory st = seisin.getDealState(id);
        assertEq(uint8(st.state), uint8(Seisin.State.Settled));
        assertEq(uint8(st.reason), uint8(Seisin.Reason.BuyerAccepted));

        // NFT transferred to buyer
        assertEq(processor.ownerOf(TOKEN_ID), buyer);

        // USDC: 1% fee, 99% to seller
        uint128 fee = uint128(uint256(PRICE) * FEE_BPS / 10_000);
        assertEq(usdc.balanceOf(seller), sellerBefore + PRICE - fee);
        assertEq(usdc.balanceOf(treasury), treasuryBefore + fee);
        assertEq(usdc.balanceOf(address(seisin)), 0);

        // Active deal cleared
        assertEq(seisin.activeDealOf(address(processor), TOKEN_ID), 0);

        // Fingerprint settled
        Seisin.DealFingerprints memory fp2 = seisin.getDealFingerprints(id);
        assertEq(fp2.settled, fp.submitted);
    }

    function test_accept_reverts_notBuyer() public {
        uint256 id = _openFundSubmit();
        Seisin.DealFingerprints memory fp = seisin.getDealFingerprints(id);
        vm.prank(seller);
        vm.expectRevert(Seisin.NotBuyer.selector);
        seisin.accept(id, 1, fp.submitted);
    }

    function test_accept_reverts_wrongRound() public {
        uint256 id = _openFundSubmit();
        Seisin.DealFingerprints memory fp = seisin.getDealFingerprints(id);
        vm.prank(buyer);
        vm.expectRevert(Seisin.BadRound.selector);
        seisin.accept(id, 2, fp.submitted);
    }

    function test_accept_reverts_wrongFingerprint() public {
        uint256 id = _openFundSubmit();
        vm.prank(buyer);
        vm.expectRevert(Seisin.BadFingerprint.selector);
        seisin.accept(id, 1, bytes32(uint256(999)));
    }

    function test_accept_reverts_afterGrace() public {
        uint256 id = _openFundSubmit();
        Seisin.DealFingerprints memory fp = seisin.getDealFingerprints(id);
        vm.warp(block.timestamp + WINDOW + 1 days + 1);
        vm.prank(buyer);
        vm.expectRevert(Seisin.TooLate.selector);
        seisin.accept(id, 1, fp.submitted);
    }

    function test_accept_withinGrace() public {
        uint256 id = _openFundSubmit();
        Seisin.DealFingerprints memory fp = seisin.getDealFingerprints(id);
        vm.warp(block.timestamp + WINDOW + 1 days - 1);
        vm.prank(buyer);
        seisin.accept(id, 1, fp.submitted);
        assertEq(uint8(seisin.getDealState(id).state), uint8(Seisin.State.Settled));
    }
}

contract SeisinChangesTest is SeisinTestBase {

    function test_requestChanges_success() public {
        uint256 id = _openFundSubmit();

        vm.prank(buyer);
        seisin.requestChanges(id, 1, "fix the logo");

        Seisin.DealState memory st = seisin.getDealState(id);
        assertEq(uint8(st.state), uint8(Seisin.State.Correcting));
        assertEq(st.corrections, 1);

        // NFT returned to seller
        assertEq(processor.ownerOf(TOKEN_ID), seller);
    }

    function test_requestChanges_thenResubmit() public {
        uint256 id = _openFundSubmit();

        vm.prank(buyer);
        seisin.requestChanges(id, 1, "fix the logo");

        // Seller re-approves and resubmits
        vm.prank(seller);
        processor.approve(address(seisin), TOKEN_ID);
        vm.prank(seller);
        seisin.submit(id, "logo fixed");

        Seisin.DealState memory st = seisin.getDealState(id);
        assertEq(uint8(st.state), uint8(Seisin.State.Submitted));
        assertEq(st.round, 2);
    }

    function test_requestChanges_maxTwoRounds() public {
        uint256 id = _openFundSubmit();

        // Round 1 correction
        vm.prank(buyer);
        seisin.requestChanges(id, 1, "round 1");
        vm.prank(seller);
        processor.approve(address(seisin), TOKEN_ID);
        vm.prank(seller);
        seisin.submit(id, "");

        // Round 2 correction
        vm.prank(buyer);
        seisin.requestChanges(id, 2, "round 2");
        vm.prank(seller);
        processor.approve(address(seisin), TOKEN_ID);
        vm.prank(seller);
        seisin.submit(id, "");

        // Round 3 should fail
        vm.prank(buyer);
        vm.expectRevert(Seisin.CorrectionsExhausted.selector);
        seisin.requestChanges(id, 3, "too many");
    }

    function test_requestChanges_reverts_afterReviewBy() public {
        uint256 id = _openFundSubmit();
        vm.warp(block.timestamp + WINDOW + 1);
        vm.prank(buyer);
        vm.expectRevert(Seisin.TooLate.selector);
        seisin.requestChanges(id, 1, "too late");
    }
}

contract SeisinDeclineTest is SeisinTestBase {

    function test_decline_success() public {
        uint256 id = _openFundSubmit();
        uint256 buyerBefore = usdc.balanceOf(buyer);

        vm.prank(buyer);
        seisin.decline(id, 1, "not what I wanted");

        Seisin.DealState memory st = seisin.getDealState(id);
        assertEq(uint8(st.state), uint8(Seisin.State.Cancelled));
        assertEq(uint8(st.reason), uint8(Seisin.Reason.BuyerDeclined));

        // USDC refunded to buyer
        assertEq(usdc.balanceOf(buyer), buyerBefore + PRICE);
        // NFT returned to seller
        assertEq(processor.ownerOf(TOKEN_ID), seller);
    }
}

contract SeisinDisputeTest is SeisinTestBase {

    function test_buyerOpensDispute() public {
        uint256 id = _openFundSubmit();
        vm.prank(buyer);
        seisin.openDispute(id, 1, "site is wrong");

        assertEq(uint8(seisin.getDealState(id).state), uint8(Seisin.State.Disputed));
    }

    function test_sellerOpensDispute_afterReviewBy() public {
        uint256 id = _openFundSubmit();
        vm.warp(block.timestamp + WINDOW + 1);
        vm.prank(seller);
        seisin.openDispute(id, 1, "buyer ghosted");

        assertEq(uint8(seisin.getDealState(id).state), uint8(Seisin.State.Disputed));
    }

    function test_sellerCannotDispute_beforeReviewBy() public {
        uint256 id = _openFundSubmit();
        vm.prank(seller);
        vm.expectRevert(Seisin.TooEarly.selector);
        seisin.openDispute(id, 1, "too early");
    }

    function test_thirdPartyCannotDispute() public {
        uint256 id = _openFundSubmit();
        vm.prank(makeAddr("random"));
        vm.expectRevert(Seisin.NotParty.selector);
        seisin.openDispute(id, 1, "");
    }

    function test_resolveRelease() public {
        uint256 id = _openFundSubmit();
        vm.prank(buyer);
        seisin.openDispute(id, 1, "");

        vm.prank(reviewer);
        seisin.resolve(id, 1, Seisin.Outcome.Release, "site looks fine");

        Seisin.DealState memory st = seisin.getDealState(id);
        assertEq(uint8(st.state), uint8(Seisin.State.Settled));
        assertEq(uint8(st.reason), uint8(Seisin.Reason.ReviewerReleased));
        assertEq(processor.ownerOf(TOKEN_ID), buyer);
    }

    function test_resolveRefund() public {
        uint256 id = _openFundSubmit();
        uint256 buyerBefore = usdc.balanceOf(buyer);
        vm.prank(buyer);
        seisin.openDispute(id, 1, "");

        vm.prank(reviewer);
        seisin.resolve(id, 1, Seisin.Outcome.Refund, "seller at fault");

        assertEq(uint8(seisin.getDealState(id).state), uint8(Seisin.State.Cancelled));
        assertEq(usdc.balanceOf(buyer), buyerBefore + PRICE);
        assertEq(processor.ownerOf(TOKEN_ID), seller);
    }

    function test_resolveReverts_notReviewer() public {
        uint256 id = _openFundSubmit();
        vm.prank(buyer);
        seisin.openDispute(id, 1, "");

        vm.prank(buyer);
        vm.expectRevert(Seisin.NotReviewer.selector);
        seisin.resolve(id, 1, Seisin.Outcome.Release, "");
    }

    function test_resolveReverts_afterDisputeBy() public {
        uint256 id = _openFundSubmit();
        vm.prank(buyer);
        seisin.openDispute(id, 1, "");

        vm.warp(block.timestamp + WINDOW + 1);
        vm.prank(reviewer);
        vm.expectRevert(Seisin.TooLate.selector);
        seisin.resolve(id, 1, Seisin.Outcome.Release, "");
    }
}

contract SeisinCancelTest is SeisinTestBase {

    function test_cancel_opened() public {
        uint256 id = _openDeal();
        vm.prank(seller);
        seisin.cancel(id);

        assertEq(uint8(seisin.getDealState(id).state), uint8(Seisin.State.Cancelled));
        assertEq(uint8(seisin.getDealState(id).reason), uint8(Seisin.Reason.SellerCancelled));
    }

    function test_cancel_funded_refunds() public {
        uint256 id = _openAndFund();
        uint256 buyerBefore = usdc.balanceOf(buyer);

        vm.prank(seller);
        seisin.cancel(id);

        assertEq(usdc.balanceOf(buyer), buyerBefore + PRICE);
        assertEq(usdc.balanceOf(address(seisin)), 0);
    }

    function test_cancel_reverts_submitted() public {
        uint256 id = _openFundSubmit();
        vm.prank(seller);
        vm.expectRevert(Seisin.BadState.selector);
        seisin.cancel(id);
    }

    function test_cancel_reverts_notSeller() public {
        uint256 id = _openDeal();
        vm.prank(buyer);
        vm.expectRevert(Seisin.NotSeller.selector);
        seisin.cancel(id);
    }
}

contract SeisinExpireTest is SeisinTestBase {

    function test_expire_opened() public {
        uint256 id = _openDeal();
        vm.warp(block.timestamp + WINDOW + 1);
        seisin.expire(id);
        assertEq(uint8(seisin.getDealState(id).state), uint8(Seisin.State.Cancelled));
        assertEq(uint8(seisin.getDealState(id).reason), uint8(Seisin.Reason.FundExpired));
    }

    function test_expire_funded() public {
        uint256 id = _openAndFund();
        uint256 buyerBefore = usdc.balanceOf(buyer);
        vm.warp(block.timestamp + WINDOW + 1);
        seisin.expire(id);
        assertEq(uint8(seisin.getDealState(id).reason), uint8(Seisin.Reason.SubmitExpired));
        assertEq(usdc.balanceOf(buyer), buyerBefore + PRICE);
    }

    function test_expire_submitted_afterGrace() public {
        uint256 id = _openFundSubmit();
        vm.warp(block.timestamp + WINDOW + 1 days + 1);
        seisin.expire(id);
        assertEq(uint8(seisin.getDealState(id).reason), uint8(Seisin.Reason.ReviewExpired));
    }

    function test_expire_disputed() public {
        uint256 id = _openFundSubmit();
        vm.prank(buyer);
        seisin.openDispute(id, 1, "");
        vm.warp(block.timestamp + WINDOW + 1);
        seisin.expire(id);
        assertEq(uint8(seisin.getDealState(id).reason), uint8(Seisin.Reason.DisputeExpired));
    }

    function test_expire_reverts_tooEarly() public {
        uint256 id = _openDeal();
        vm.expectRevert(Seisin.TooEarly.selector);
        seisin.expire(id);
    }

    function test_expire_reverts_settled() public {
        uint256 id = _openFundSubmit();
        Seisin.DealFingerprints memory fp = seisin.getDealFingerprints(id);
        vm.prank(buyer);
        seisin.accept(id, 1, fp.submitted);
        vm.expectRevert(Seisin.BadState.selector);
        seisin.expire(id);
    }
}

contract SeisinPayoutSetterTest is SeisinTestBase {

    function test_setSellerPayout() public {
        uint256 id = _openDeal();
        address newAddr = makeAddr("newPayout");
        vm.prank(seller);
        seisin.setSellerPayout(id, newAddr);
        assertEq(seisin.getDealConfig(id).sellerPayout, newAddr);
    }

    function test_setSellerPayout_reverts_notSeller() public {
        uint256 id = _openDeal();
        vm.prank(buyer);
        vm.expectRevert(Seisin.NotSeller.selector);
        seisin.setSellerPayout(id, makeAddr("x"));
    }

    function test_setSellerPayout_reverts_zeroAddress() public {
        uint256 id = _openDeal();
        vm.prank(seller);
        vm.expectRevert(Seisin.BadAddress.selector);
        seisin.setSellerPayout(id, address(0));
    }

    function test_setBuyerRefund_reverts_terminalState() public {
        uint256 id = _openDeal();
        vm.prank(seller);
        seisin.cancel(id);
        vm.prank(buyer);
        vm.expectRevert(Seisin.BadState.selector);
        seisin.setBuyerRefund(id, makeAddr("x"));
    }
}

contract SeisinViewsTest is SeisinTestBase {

    function test_dealCount() public {
        _openDeal();
        assertEq(seisin.dealCount(seller, 0), 1);
        assertEq(seisin.dealCount(buyer, 1), 1);
        assertEq(seisin.dealCount(reviewer, 2), 1);
        assertEq(seisin.dealCount(makeAddr("nobody"), 0), 0);
    }

    function test_dealsOf() public {
        uint256 id = _openDeal();
        uint256[] memory ids = seisin.dealsOf(seller, 0, 0, 10);
        assertEq(ids.length, 1);
        assertEq(ids[0], id);
    }

    function test_quoteFee() public view {
        uint128 fee = seisin.quoteFee(100e6);
        assertEq(fee, 1e6); // 1% of 100
    }

    function test_quoteFee_zero() public {
        Seisin noFeeSeisin = new Seisin(
            address(usdc), address(factory), address(opener), address(registry),
            address(0), 0, MIN_PRICE, MAX_PRICE, true, 0, true, MAX_FILES, 0
        );
        assertEq(noFeeSeisin.quoteFee(100e6), 0);
    }
}

contract SeisinFeeTest is SeisinTestBase {

    function test_zeroFee() public {
        Seisin noFeeSeisin = new Seisin(
            address(usdc), address(factory), address(opener), address(registry),
            address(0), 0, MIN_PRICE, MAX_PRICE, true, 0, true, MAX_FILES, 0
        );

        vm.prank(buyer);
        usdc.approve(address(noFeeSeisin), type(uint256).max);
        vm.prank(seller);
        processor.approve(address(noFeeSeisin), TOKEN_ID);

        (Seisin.OpenParams memory p, Seisin.OpenWindows memory w) = _defaultOpenParams();
        vm.prank(seller);
        uint256 id = noFeeSeisin.open(p, w, "");

        vm.prank(buyer);
        noFeeSeisin.fund(id);

        vm.prank(seller);
        noFeeSeisin.submit(id, "");

        Seisin.DealFingerprints memory fp = noFeeSeisin.getDealFingerprints(id);
        uint256 sellerBefore = usdc.balanceOf(seller);

        vm.prank(buyer);
        noFeeSeisin.accept(id, 1, fp.submitted);

        assertEq(usdc.balanceOf(seller), sellerBefore + PRICE);
        assertEq(usdc.balanceOf(treasury), 0);
    }
}
