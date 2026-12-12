package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"
)

// The review document the page shares, mirrored from core/src/share.ts
// (checkShared). It holds findings, never the plan. The server checks shape
// and limits and stores the re-encoded struct, so a stored document holds only
// these fields whatever the request carried.

const (
	maxFindings = 200
	maxEvidence = 6
	maxTitle    = 120
	maxAddress  = 300
	maxText     = 400
	maxValue    = 200
	maxCount    = 100_000
)

var (
	rules      = map[string]bool{"stateful-destroy": true, "stateful-replace": true, "replace": true, "refactor": true, "exposure": true, "iam": true, "protection": true, "secret": true}
	severities = map[string]bool{"hold": true, "review": true, "note": true}
	verdicts   = map[string]bool{"hold": true, "review": true, "routine": true}
)

type Evidence struct {
	Path   string `json:"path"`
	Before string `json:"before"`
	After  string `json:"after"`
}

type Moved struct {
	From string `json:"from"`
	To   string `json:"to"`
}

type Finding struct {
	Rule     string     `json:"rule"`
	Severity string     `json:"severity"`
	Address  string     `json:"address"`
	Title    string     `json:"title"`
	Detail   string     `json:"detail"`
	Evidence []Evidence `json:"evidence"`
	Moved    *Moved     `json:"moved,omitempty"`
}

type Counts struct {
	Create  int `json:"create"`
	Update  int `json:"update"`
	Replace int `json:"replace"`
	Delete  int `json:"delete"`
	Move    int `json:"move"`
}

type Review struct {
	V                int       `json:"v"`
	Title            string    `json:"title"`
	TerraformVersion string    `json:"terraformVersion"`
	Verdict          string    `json:"verdict"`
	Counts           Counts    `json:"counts"`
	Findings         []Finding `json:"findings"`
}

var errBadReview = errors.New("bad review")

func bad(format string, a ...any) error {
	return fmt.Errorf("%w: %s", errBadReview, fmt.Sprintf(format, a...))
}

// text reports whether s is valid UTF-8 within max characters and free of
// control characters other than tab and newline. Empty is allowed only when
// empty is true.
func text(s string, max int, empty bool) bool {
	if !empty && strings.TrimSpace(s) == "" {
		return false
	}
	if !utf8.ValidString(s) || utf8.RuneCountInString(s) > max {
		return false
	}
	for _, r := range s {
		if r < 0x20 && r != '\t' && r != '\n' {
			return false
		}
	}
	return true
}

// decodeReview parses and checks a request body, returning the canonical
// encoding to store.
func decodeReview(body []byte) ([]byte, error) {
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	var r Review
	if err := dec.Decode(&r); err != nil {
		return nil, bad("not a Radius review")
	}
	if dec.More() {
		return nil, bad("trailing data after the review")
	}
	if err := r.check(); err != nil {
		return nil, err
	}
	return json.Marshal(r)
}

func (r *Review) check() error {
	if r.V != 1 {
		return bad("unknown review version")
	}
	if !text(r.Title, maxTitle, false) {
		return bad("the title is missing or too long")
	}
	if !text(r.TerraformVersion, 40, false) {
		return bad("the Terraform version is missing or too long")
	}
	if !verdicts[r.Verdict] {
		return bad("unknown verdict")
	}
	for _, n := range []int{r.Counts.Create, r.Counts.Update, r.Counts.Replace, r.Counts.Delete, r.Counts.Move} {
		if n < 0 || n > maxCount {
			return bad("a count is out of range")
		}
	}
	if r.Findings == nil {
		r.Findings = []Finding{}
	}
	if len(r.Findings) > maxFindings {
		return bad("a review holds at most %d findings", maxFindings)
	}
	for i := range r.Findings {
		f := &r.Findings[i]
		if !rules[f.Rule] {
			return bad("unknown rule")
		}
		if !severities[f.Severity] {
			return bad("unknown severity")
		}
		if !text(f.Address, maxAddress, false) || !text(f.Title, maxText, false) || !text(f.Detail, maxText, false) {
			return bad("a finding's address, title or detail is missing or too long")
		}
		if f.Evidence == nil {
			f.Evidence = []Evidence{}
		}
		if len(f.Evidence) > maxEvidence {
			return bad("a finding holds at most %d pieces of evidence", maxEvidence)
		}
		for _, e := range f.Evidence {
			if !text(e.Path, maxAddress, false) || !text(e.Before, maxValue, true) || !text(e.After, maxValue, true) {
				return bad("evidence is missing or too long")
			}
		}
		if f.Moved != nil && (!text(f.Moved.From, maxAddress, false) || !text(f.Moved.To, maxAddress, false)) {
			return bad("a moved block is missing an address")
		}
	}
	return nil
}
