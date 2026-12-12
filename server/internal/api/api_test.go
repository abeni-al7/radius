package api

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/abeni-al7/cool-proj/projects/radius/server/internal/store"
)

const origin = "https://radius.example"

// builtInDoc is the orders example as core/src/share.ts shares it; a core test
// keeps the two in step.
var builtInDoc = func() string {
	b, err := os.ReadFile("testdata/orders-review.json")
	if err != nil {
		panic(err)
	}
	return strings.TrimSpace(string(b))
}()

func newTestServer(t *testing.T) (*Server, *time.Time) {
	t.Helper()
	now := time.Date(2026, 12, 12, 12, 0, 0, 0, time.UTC)
	s := New(Config{
		AllowedOrigins: []string{origin},
		TTL:            30 * 24 * time.Hour,
		MaxBodyBytes:   64 << 10,
		SharesPerHour:  3,
		ReadsPerMinute: 100,
		Version:        "test",
	}, store.NewMemory(), slog.New(slog.NewTextHandler(io.Discard, nil)))
	s.now = func() time.Time { return now }
	return s, &now
}

func do(t *testing.T, s *Server, method, path, body string, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Origin", origin)
	req.Header.Set("Content-Type", "application/json")
	for k, v := range headers {
		if v == "" {
			req.Header.Del(k)
		} else {
			req.Header.Set(k, v)
		}
	}
	rec := httptest.NewRecorder()
	s.Handler().ServeHTTP(rec, req)
	return rec
}

func TestShareReadDelete(t *testing.T) {
	s, now := newTestServer(t)
	rec := do(t, s, "POST", "/api/reviews", builtInDoc, nil)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create: %d %s", rec.Code, rec.Body)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != origin {
		t.Fatalf("CORS origin = %q", got)
	}
	var c created
	_ = json.Unmarshal(rec.Body.Bytes(), &c)
	if !idPattern.MatchString(c.ID) || len(c.DeleteKey) < 40 {
		t.Fatalf("id %q key %q", c.ID, c.DeleteKey)
	}

	rec = do(t, s, "GET", "/api/reviews/"+c.ID, "", nil)
	var got struct {
		Review Review `json:"review"`
	}
	if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &got) != nil || got.Review.Title != "Orders service: queue moved into a module" || len(got.Review.Findings) != 7 {
		t.Fatalf("get: %d %s", rec.Code, rec.Body)
	}

	if rec := do(t, s, "DELETE", "/api/reviews/"+c.ID, "", map[string]string{"Authorization": "Bearer AAAA"}); rec.Code != http.StatusForbidden {
		t.Fatalf("wrong key: %d", rec.Code)
	}
	if rec := do(t, s, "DELETE", "/api/reviews/"+c.ID, "", map[string]string{"Authorization": "Bearer " + c.DeleteKey}); rec.Code != http.StatusNoContent {
		t.Fatalf("delete: %d %s", rec.Code, rec.Body)
	}
	if rec := do(t, s, "GET", "/api/reviews/"+c.ID, "", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("after delete: %d", rec.Code)
	}

	// Links expire.
	rec = do(t, s, "POST", "/api/reviews", builtInDoc, nil)
	_ = json.Unmarshal(rec.Body.Bytes(), &c)
	*now = now.Add(31 * 24 * time.Hour)
	if rec := do(t, s, "GET", "/api/reviews/"+c.ID, "", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("expired: %d", rec.Code)
	}
}

func TestRefusesForeignOriginsAndBadBodies(t *testing.T) {
	s, _ := newTestServer(t)
	// Refused bodies count against the hourly allowance too; give this test room.
	s.shares = NewLimiter(100, time.Hour)
	cases := []struct {
		name    string
		body    string
		headers map[string]string
		want    int
	}{
		{"foreign origin", builtInDoc, map[string]string{"Origin": "https://evil.example"}, http.StatusForbidden},
		{"form post", builtInDoc, map[string]string{"Content-Type": "text/plain"}, http.StatusUnsupportedMediaType},
		{"too large", `{"v":1,"title":"` + strings.Repeat("x", 70<<10) + `"}`, nil, http.StatusRequestEntityTooLarge},
		{"unknown field", strings.Replace(builtInDoc, `"v": 1`, `"v": 1, "plan": {}`, 1), nil, http.StatusBadRequest},
		{"unknown verdict", strings.Replace(builtInDoc, `"verdict": "hold"`, `"verdict": "ship"`, 1), nil, http.StatusBadRequest},
		{"unknown rule", strings.Replace(builtInDoc, `"rule": "iam"`, `"rule": "vibes"`, 1), nil, http.StatusBadRequest},
		{"negative count", strings.Replace(builtInDoc, `"create": 2`, `"create": -2`, 1), nil, http.StatusBadRequest},
		{"empty address", strings.Replace(builtInDoc, `"address": "aws_db_instance.orders"`, `"address": " "`, 1), nil, http.StatusBadRequest},
		{"control character", strings.Replace(builtInDoc, `"title": "Orders service`, `"title": "Orders\u0007service`, 1), nil, http.StatusBadRequest},
		{"long value", strings.Replace(builtInDoc, `"before": "false"`, `"before": "`+strings.Repeat("x", 201)+`"`, 1), nil, http.StatusBadRequest},
		{"not a number", strings.Replace(builtInDoc, `"create": 2`, `"create": "2"`, 1), nil, http.StatusBadRequest},
		{"trailing data", builtInDoc + `{}`, nil, http.StatusBadRequest},
	}
	for _, c := range cases {
		if rec := do(t, s, "POST", "/api/reviews", c.body, c.headers); rec.Code != c.want {
			t.Errorf("%s: got %d want %d: %s", c.name, rec.Code, c.want, rec.Body)
		}
	}
	if rec := do(t, s, "GET", "/api/reviews/not-an-id", "", nil); rec.Code != http.StatusNotFound {
		t.Errorf("bad id: %d", rec.Code)
	}
}

func TestStoresOnlyKnownFields(t *testing.T) {
	doc, err := decodeReview([]byte(builtInDoc))
	if err != nil {
		t.Fatal(err)
	}
	var back Review
	if err := json.Unmarshal(doc, &back); err != nil || back.Counts.Update != 5 || len(back.Findings) != 7 || back.Findings[2].Moved == nil {
		t.Fatalf("round trip lost fields: %s", doc)
	}
	if strings.Contains(string(doc), "resource_changes") {
		t.Fatalf("stored more than the review: %s", doc)
	}
}

func TestRateLimitsSharesPerAddress(t *testing.T) {
	s, _ := newTestServer(t)
	for i := range 3 {
		if rec := do(t, s, "POST", "/api/reviews", builtInDoc, nil); rec.Code != http.StatusCreated {
			t.Fatalf("share %d: %d", i, rec.Code)
		}
	}
	rec := do(t, s, "POST", "/api/reviews", builtInDoc, nil)
	if rec.Code != http.StatusTooManyRequests || rec.Header().Get("Retry-After") == "" {
		t.Fatalf("fourth share: %d %q", rec.Code, rec.Header().Get("Retry-After"))
	}
}
