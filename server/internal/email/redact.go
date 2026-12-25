package email

import "strings"

// RedactAddress keeps the first character of the local part and replaces
// each remaining local-part character with '*'. The domain is unchanged.
// Input is lowercased. Invalid or empty addresses return "".
//
//	jonathan@example.com → j*******@example.com
func RedactAddress(addr string) string {
	addr = strings.TrimSpace(strings.ToLower(addr))
	at := strings.LastIndexByte(addr, '@')
	if at < 1 || at == len(addr)-1 {
		return ""
	}
	local, domain := addr[:at], addr[at+1:]
	if local == "" || domain == "" || strings.Contains(domain, " ") {
		return ""
	}
	if len(local) == 1 {
		return local + "@" + domain
	}
	return string(local[0]) + strings.Repeat("*", len(local)-1) + "@" + domain
}
