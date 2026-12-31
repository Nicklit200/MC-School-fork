package com.mcschool.flashcard.trialleads;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

class GeoIpCountryServiceTest {
    @Test void onlyTheNetworkPartOfAnAddressIsPassedOn() {
        assertEquals("203.0.113.0", GeoIpCountryService.networkOnly("203.0.113.77"));
        assertEquals("2001:db8:1:0:0:0:0:0", GeoIpCountryService.networkOnly("2001:db8:1:2:3:4:5:6"));
        assertNull(GeoIpCountryService.networkOnly("evil.example"));
    }
}
