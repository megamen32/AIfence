package main

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/airlockrun/agentsdk"
	"github.com/google/uuid"
)

const cabinetAudience = "userio-airlock:870d47ee-6234-4109-a6b3-3e06f960a094"
const cabinetHost = "userio-dion-local.localhost:42080"
const cabinetUpstream = "http://userio-dion-empty:18093"
const cabinetMaxBody = 32 << 20

type cabinetSigner struct{ db *agentsdk.AgentDB }
type cabinetProof struct {
	Audience string `json:"aud"`
	Subject  string `json:"sub"`
	Method   string `json:"method"`
	URI      string `json:"uri"`
	BodyHash string `json:"body_sha256"`
	Expires  int64  `json:"exp"`
	Nonce    string `json:"nonce"`
}

func (s cabinetSigner) key(ctx context.Context) (ed25519.PrivateKey, error) {
	var key []byte
	err := s.db.QueryRowContext(ctx, "SELECT private_key FROM cabinet_signer WHERE id=1").Scan(&key)
	if err == sql.ErrNoRows {
		_, candidate, e := ed25519.GenerateKey(rand.Reader)
		if e != nil {
			return nil, e
		}
		if _, e = s.db.ExecContext(ctx, "INSERT INTO cabinet_signer(id,private_key) VALUES (1,$1) ON CONFLICT (id) DO NOTHING", []byte(candidate)); e != nil {
			return nil, e
		}
		err = s.db.QueryRowContext(ctx, "SELECT private_key FROM cabinet_signer WHERE id=1").Scan(&key)
	}
	if err != nil {
		return nil, err
	}
	if len(key) != ed25519.PrivateKeySize {
		return nil, fmt.Errorf("invalid cabinet signer")
	}
	return ed25519.PrivateKey(key), nil
}
func makeCabinetProof(key ed25519.PrivateKey, userID, method, uri string, body []byte, now time.Time) (string, error) {
	uid, err := uuid.Parse(userID)
	if err != nil || uid == uuid.Nil {
		return "", fmt.Errorf("invalid user")
	}
	p := cabinetProof{cabinetAudience, uid.String(), method, uri, fmt.Sprintf("%x", sha256.Sum256(body)), now.Add(time.Minute).Unix(), uuid.NewString()}
	raw, err := json.Marshal(p)
	if err != nil {
		return "", err
	}
	enc := base64.RawURLEncoding.EncodeToString
	return enc(raw) + "." + enc(ed25519.Sign(key, raw)), nil
}
func cabinetPath(method, path string) bool {
	if strings.Contains(path, "\\") || strings.Contains(path, "\x00") {
		return false
	}
	for _, s := range strings.Split(path, "/") {
		if s == "." || s == ".." {
			return false
		}
	}
	if strings.HasPrefix(path, "/telegram-qr/") || path == "/telegram-qr" ||
		strings.HasPrefix(path, "/whatsapp-qr/") || path == "/whatsapp-qr" {
		return method == "GET" || method == "POST"
	}
	if method == "GET" {
		switch path {
		case "/", "/app", "/accounts", "/connect-phone", "/connect-mcp", "/docs", "/telemost", "/vk/callback", "/login", "/welcome", "/signup", "/authorize":
			return true
		}
		for _, p := range []string{"/app/", "/app-assets/", "/assets/", "/accounts/", "/vk/", "/matrix/connect/", "/mail/connect/", "/gmail/connect/", "/v1/", "/docs/"} {
			if strings.HasPrefix(path, p) {
				return true
			}
		}
		return false
	}
	if method == "POST" && (path == "/auth/logout" || path == "/authorize") {
		return true
	}
	if method != "POST" && method != "PATCH" && method != "DELETE" {
		return false
	}
	if !strings.HasPrefix(path, "/v1/") {
		return false
	}
	// Never proxy service-only ingress, auth or global administrative paths.
	for _, p := range []string{"/v1/admin", "/v1/messages", "/v1/inbound", "/v1/ingress", "/v1/auth", "/v1/questions/operation", "/v1/calls/matrix/noticeplace", "/v1/calls/telegram/noticeplace", "/v1/ai-runs", "/v1/ai-presets"} {
		if path == p || strings.HasPrefix(path, p+"/") {
			return false
		}
	}
	return true
}
func registerCabinet(a *agentsdk.Agent) {
	signer := cabinetSigner{a.DB()}
	client := &http.Client{Timeout: 3 * time.Minute, Transport: &http.Transport{Proxy: nil, MaxIdleConnsPerHost: 8}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	upstream, _ := url.Parse(cabinetUpstream)
	handle := func(w http.ResponseWriter, r *http.Request) error {
		u, ok := agentsdk.CallerFromContext(r.Context()).User()
		if !ok {
			return agentsdk.NewHTTPError(403, "UserIO requires a signed-in Airlock user", nil)
		}
		if !cabinetPath(r.Method, r.URL.Path) {
			http.NotFound(w, r)
			return nil
		}
		if r.URL.Path == "/login" || r.URL.Path == "/welcome" || r.URL.Path == "/signup" || r.URL.Path == "/auth/logout" {
			http.Redirect(w, r, "/", http.StatusSeeOther)
			return nil
		}
		r.Body = http.MaxBytesReader(w, r.Body, cabinetMaxBody)
		body, err := io.ReadAll(r.Body)
		if err != nil {
			return agentsdk.NewHTTPError(413, "UserIO request too large", err)
		}
		target := *upstream
		target.Path = r.URL.Path
		target.RawPath = r.URL.RawPath
		target.RawQuery = r.URL.RawQuery
		key, err := signer.key(r.Context())
		if err != nil {
			return err
		}
		proof, err := makeCabinetProof(key, u.ID, r.Method, target.RequestURI(), body, time.Now())
		if err != nil {
			return err
		}
		req, err := http.NewRequestWithContext(r.Context(), r.Method, target.String(), bytes.NewReader(body))
		if err != nil {
			return err
		}
		// Only forward the content negotiation fields. Never forward browser cookies,
		// bearer tokens, or caller-supplied identity / forwarding headers.
		for _, h := range []string{"Accept", "Content-Type", "Range", "If-None-Match", "If-Modified-Since"} {
			if v := r.Header.Get(h); v != "" {
				req.Header.Set(h, v)
			}
		}
		req.Host = cabinetHost
		req.Header.Set("X-Forwarded-Proto", "http")
		req.Header.Set("X-UserIO-Airlock-Assertion", proof)
		resp, err := client.Do(req)
		if err != nil {
			return agentsdk.NewHTTPError(502, "UserIO backend unavailable", err)
		}
		defer resp.Body.Close()
		for _, h := range []string{"Content-Type", "Content-Disposition", "Content-Encoding", "Content-Range", "Accept-Ranges", "Last-Modified", "ETag"} {
			if v := resp.Header.Get(h); v != "" {
				w.Header().Set(h, v)
			}
		}
		w.Header().Set("Cache-Control", "private, no-store")
		if loc := resp.Header.Get("Location"); loc != "" {
			parsed, e := url.Parse(loc)
			oauthCallback := e == nil && r.URL.Path == "/authorize" && parsed.Scheme == "http" && parsed.Host == "localhost:42080" && parsed.Path == "/api/v1/credentials/oauth/callback" && parsed.User == nil && parsed.Fragment == ""
			if !oauthCallback && (e != nil || parsed.IsAbs() || parsed.Host != "" || !strings.HasPrefix(loc, "/") || strings.HasPrefix(loc, "//")) {
				return agentsdk.NewHTTPError(502, "Unsupported UserIO redirect", nil)
			}
			w.Header().Set("Location", loc)
		}
		w.WriteHeader(resp.StatusCode)
		_, err = io.Copy(w, resp.Body)
		return err
	}
	a.RegisterRoute(&agentsdk.Route{Method: "GET", Path: "/", Access: agentsdk.AccessUser, Logging: agentsdk.LoggingOff, Description: "Native personal UserIO cabinet", Handler: handle})
	for _, m := range []string{"POST", "PATCH", "DELETE"} {
		a.RegisterRoute(&agentsdk.Route{Method: m, Path: "/v1/", Access: agentsdk.AccessUser, Logging: agentsdk.LoggingOff, Description: "Personal UserIO API", Handler: handle})
	}
	for _, prefix := range []string{"/telegram-qr/", "/whatsapp-qr/"} {
		a.RegisterRoute(&agentsdk.Route{Method: "POST", Path: prefix, Access: agentsdk.AccessUser, Logging: agentsdk.LoggingOff, Description: "Personal messenger enrollment", Handler: handle})
	}
	a.RegisterRoute(&agentsdk.Route{Method: "POST", Path: "/authorize", Access: agentsdk.AccessUser, Logging: agentsdk.LoggingOff, Description: "Authorize personal UserIO MCP connection", Handler: handle})
	a.RegisterRoute(&agentsdk.Route{Method: "POST", Path: "/auth/logout", Access: agentsdk.AccessUser, Logging: agentsdk.LoggingOff, Description: "Return to the Airlock cabinet; use Airlock to sign out", Handler: handle})
	a.RegisterRoute(&agentsdk.Route{Method: "GET", Path: "/cabinet-verification-key", Access: agentsdk.AccessAdmin, Logging: agentsdk.LoggingOff, Description: "Public verification key of the cabinet integration", Handler: func(w http.ResponseWriter, r *http.Request) error {
		key, err := signer.key(r.Context())
		if err != nil {
			return err
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		return json.NewEncoder(w).Encode(map[string]string{"algorithm": "Ed25519", "audience": cabinetAudience, "public_key": base64.RawURLEncoding.EncodeToString(key.Public().(ed25519.PublicKey))})
	}})
}
