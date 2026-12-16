package email

import "testing"

func TestRedactAddress(t *testing.T) {
	cases := []struct {
		in, want string
	}{
		{"", ""},
		{"not-an-email", ""},
		{"@example.com", ""},
		{"j@", ""},
		{"j@example.com", "j@example.com"},
		{"jo@example.com", "j*@example.com"},
		{"jon@example.com", "j**@example.com"},
		{"jonathan@example.com", "j*******@example.com"},
		{"Jonathan@Example.COM", "j*******@example.com"},
		{"a.b+tag@sub.example.co.uk", "a******@sub.example.co.uk"},
	}
	for _, c := range cases {
		if got := RedactAddress(c.in); got != c.want {
			t.Errorf("RedactAddress(%q) = %q, want %q", c.in, got, c.want)
		}
	}
}
