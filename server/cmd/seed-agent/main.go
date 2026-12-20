// Command seed-agent signs in as a test account and pushes encrypted sample
// records (Kitchen project + lists) via /api/v1/sync/push. The server never
// sees plaintext; encryption uses the same suite as the web client (ALG=1).
//
// Local use only. Defaults to http://localhost:8080. Production
// (dayrule.app) is refused unless -allow-production is set.
//
//	DAYRULE_CREDS=$HOME/.config/dayrule/creds go run ./cmd/seed-agent
package main

import (
	"context"
	"flag"
	"fmt"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jonhadfield/dayrule/server/internal/deviceclient"
)

func main() {
	apiFlag := flag.String("api", "", "API origin (default DAYRULE_API or http://localhost:8080)")
	credsPath := flag.String("creds", "", "path to email\\npassword file (default DAYRULE_CREDS)")
	allowProduction := flag.Bool("allow-production", false, "allow seeding dayrule.app")
	allowReview := flag.Bool("allow-review", false, "allow an App Review mailbox")
	flag.Parse()

	api, email, password, err := resolveCreds(*apiFlag, *credsPath)
	if err != nil {
		fatal(err)
	}
	if err := refuseUnsafeTarget(api, email, *allowProduction, *allowReview); err != nil {
		fatal(err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	n, err := seed(ctx, api, email, password)
	if err != nil {
		fatal(err)
	}
	fmt.Printf("seeded %d records (Kitchen + sample lists)\n", n)
}

func fatal(err error) {
	fmt.Fprintln(os.Stderr, "seed-agent:", err)
	os.Exit(1)
}

func resolveCreds(apiFlag, credsPath string) (api, email, password string, err error) {
	api = strings.TrimSpace(apiFlag)
	if api == "" {
		api = strings.TrimSpace(os.Getenv("DAYRULE_API"))
	}
	if api == "" {
		api = "http://localhost:8080"
	}
	if credsPath == "" {
		credsPath = strings.TrimSpace(os.Getenv("DAYRULE_CREDS"))
	}
	if credsPath != "" {
		email, password, err = readCredsFile(credsPath)
		return api, email, password, err
	}
	email = os.Getenv("DAYRULE_EMAIL")
	password = os.Getenv("DAYRULE_PASSWORD")
	if strings.TrimSpace(email) == "" || strings.TrimSpace(password) == "" {
		return "", "", "", fmt.Errorf("set DAYRULE_EMAIL and DAYRULE_PASSWORD, or DAYRULE_CREDS / -creds (email on line 1, password on line 2)")
	}
	return api, email, password, nil
}

func readCredsFile(path string) (email, password string, err error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return "", "", err
	}
	var lines []string
	for _, ln := range strings.Split(string(b), "\n") {
		ln = strings.TrimSuffix(ln, "\r")
		if ln == "" || strings.HasPrefix(ln, "#") {
			continue
		}
		lines = append(lines, ln)
	}
	if len(lines) < 2 {
		return "", "", fmt.Errorf("%s: need email on line 1 and password on line 2", path)
	}
	return lines[0], lines[1], nil
}

func refuseUnsafeTarget(api, email string, allowProduction, allowReview bool) error {
	u, err := url.Parse(api)
	if err != nil || u.Host == "" {
		return fmt.Errorf("invalid API origin %q", api)
	}
	host := strings.ToLower(u.Hostname())
	if (host == "dayrule.app" || host == "www.dayrule.app") && !allowProduction {
		return fmt.Errorf("refusing production host %s (pass -allow-production to override)", host)
	}
	if strings.Contains(strings.ToLower(email), "appreview") && !allowReview {
		return fmt.Errorf("refusing App Review mailbox")
	}
	return nil
}

func seed(ctx context.Context, api, email, password string) (int, error) {
	s, err := deviceclient.Login(ctx, api, email, password)
	if err != nil {
		return 0, err
	}
	defer s.Close()

	now := time.Now().UTC()
	today := now.Format("2006-01-02")
	sched := now.Add(48 * time.Hour).Format("2006-01-02")
	iso := now.Format("2006-01-02T15:04:05.000Z")
	tick := hlcTick(now)

	clock := func(fields ...string) map[string]string {
		c := make(map[string]string, len(fields))
		for _, f := range fields {
			c[f] = tick
		}
		return c
	}

	projID := uuid.NewString()
	paintID := uuid.NewString()
	check1 := uuid.NewString()
	check2 := uuid.NewString()
	inbox1 := uuid.NewString()
	inbox2 := uuid.NewString()
	todayID := uuid.NewString()
	schedID := uuid.NewString()

	entities := []struct {
		key string
		val map[string]any
	}{
		{
			key: "projects/" + projID,
			val: map[string]any{
				"type": "project", "id": projID,
				"createdAt": iso, "updatedAt": iso,
				"title": "Kitchen", "notes": "", "status": "open",
				"start": "ready", "tonight": false, "tagIds": []any{},
				"order": "a0",
				"clock": clock("type", "id", "createdAt", "updatedAt", "title", "notes", "status", "start", "tonight", "tagIds", "order"),
			},
		},
		{
			key: "todos/" + paintID,
			val: map[string]any{
				"type": "todo", "id": paintID,
				"createdAt": iso, "updatedAt": iso,
				"title": "Paint the cupboards", "notes": "",
				"projectId": projID, "status": "open", "start": "ready",
				"tonight": false, "tagIds": []any{}, "order": "a0",
				"clock": clock("type", "id", "createdAt", "updatedAt", "title", "notes", "projectId", "status", "start", "tonight", "tagIds", "order"),
			},
		},
		{
			key: "checklistItems/" + check1,
			val: map[string]any{
				"type": "checklistItem", "id": check1,
				"createdAt": iso, "updatedAt": iso,
				"todoId": paintID, "title": "Sand the doors", "done": false, "order": "a0",
				"clock": clock("type", "id", "createdAt", "updatedAt", "todoId", "title", "done", "order"),
			},
		},
		{
			key: "checklistItems/" + check2,
			val: map[string]any{
				"type": "checklistItem", "id": check2,
				"createdAt": iso, "updatedAt": iso,
				"todoId": paintID, "title": "Apply primer", "done": false, "order": "a1",
				"clock": clock("type", "id", "createdAt", "updatedAt", "todoId", "title", "done", "order"),
			},
		},
		{
			key: "todos/" + inbox1,
			val: map[string]any{
				"type": "todo", "id": inbox1,
				"createdAt": iso, "updatedAt": iso,
				"title": "Buy brushes", "notes": "", "status": "open",
				"start": "inbox", "tonight": false, "tagIds": []any{}, "order": "a0",
				"clock": clock("type", "id", "createdAt", "updatedAt", "title", "notes", "status", "start", "tonight", "tagIds", "order"),
			},
		},
		{
			key: "todos/" + inbox2,
			val: map[string]any{
				"type": "todo", "id": inbox2,
				"createdAt": iso, "updatedAt": iso,
				"title": "Measure the shelves", "notes": "", "status": "open",
				"start": "inbox", "tonight": false, "tagIds": []any{}, "order": "a1",
				"clock": clock("type", "id", "createdAt", "updatedAt", "title", "notes", "status", "start", "tonight", "tagIds", "order"),
			},
		},
		{
			key: "todos/" + todayID,
			val: map[string]any{
				"type": "todo", "id": todayID,
				"createdAt": iso, "updatedAt": iso,
				"title": "Clear the worktop", "notes": "", "status": "open",
				"start": "ready", "startDate": today, "tonight": false,
				"tagIds": []any{}, "order": "a0", "todayOrder": "a0",
				"clock": clock("type", "id", "createdAt", "updatedAt", "title", "notes", "status", "start", "startDate", "tonight", "tagIds", "order", "todayOrder"),
			},
		},
		{
			key: "todos/" + schedID,
			val: map[string]any{
				"type": "todo", "id": schedID,
				"createdAt": iso, "updatedAt": iso,
				"title": "Order paint samples", "notes": "", "status": "open",
				"start": "ready", "startDate": sched, "tonight": false,
				"tagIds": []any{}, "order": "a0",
				"clock": clock("type", "id", "createdAt", "updatedAt", "title", "notes", "status", "start", "startDate", "tonight", "tagIds", "order"),
			},
		},
	}

	ok := 0
	for _, e := range entities {
		if _, err := s.PushNew(ctx, e.key, e.val); err != nil {
			return ok, err
		}
		ok++
	}
	return ok, nil
}

func hlcTick(t time.Time) string {
	return padLeft(base36(uint64(t.UnixMilli())), 9) + "-0000-seedagent"
}

func base36(n uint64) string {
	const digits = "0123456789abcdefghijklmnopqrstuvwxyz"
	if n == 0 {
		return "0"
	}
	var b []byte
	for n > 0 {
		b = append([]byte{digits[n%36]}, b...)
		n /= 36
	}
	return string(b)
}

func padLeft(s string, w int) string {
	for len(s) < w {
		s = "0" + s
	}
	return s
}
