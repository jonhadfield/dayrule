package main

import "testing"

func TestRefuseProductionByDefault(t *testing.T) {
	err := refuseUnsafeTarget("https://dayrule.app", "agent@example.com", false, false)
	if err == nil {
		t.Fatal("expected production host to be refused")
	}
	if err := refuseUnsafeTarget("https://dayrule.app", "agent@example.com", true, false); err != nil {
		t.Fatalf("allow production: %v", err)
	}
	if err := refuseUnsafeTarget("http://localhost:8080", "agent@example.com", false, false); err != nil {
		t.Fatalf("localhost: %v", err)
	}
}

func TestRefuseAppReviewMailbox(t *testing.T) {
	err := refuseUnsafeTarget("http://localhost:8080", "appreview@example.com", false, false)
	if err == nil {
		t.Fatal("expected App Review mailbox to be refused")
	}
	if err := refuseUnsafeTarget("http://localhost:8080", "appreview@example.com", false, true); err != nil {
		t.Fatalf("allow review: %v", err)
	}
}
