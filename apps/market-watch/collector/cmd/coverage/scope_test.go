package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestSoftMagazinStandaloneVariantPreservesScope(t *testing.T) {
	for _, tt := range []struct{ category, want string }{
		{"unknown", "category_pending"},
		{"hardware", "out_of_scope"},
		{"software", "priced"},
	} {
		t.Run(tt.category, func(t *testing.T) {
			root := t.TempDir()
			dir := filepath.Join(root, "softmagazin")
			if err := os.Mkdir(dir, 0700); err != nil {
				t.Fatal(err)
			}
			u := "https://fixture.invalid/product/a"
			write := func(name string, v any) {
				b, err := json.Marshal(v)
				if err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(filepath.Join(dir, name), append(b, '\n'), 0600); err != nil {
					t.Fatal(err)
				}
			}
			write("inventory.json", map[string]any{"variant_urls": []string{u}})
			write("pages.jsonl", map[string]any{
				"url": u, "category": tt.category, "state": "unclassified",
				"variants": []map[string]string{{"url": u, "status": "priced"}},
			})
			if err := os.WriteFile(filepath.Join(dir, "excluded.jsonl"), nil, 0600); err != nil {
				t.Fatal(err)
			}
			r := register{}
			if err := r.competitors(root, "softmagazin"); err != nil {
				t.Fatal(err)
			}
			got := r["softmagazin|вариант|"+u]
			if got == nil || got.State != tt.want {
				t.Fatalf("got %+v, want %s", got, tt.want)
			}
		})
	}
}

func TestSoftMapEncodedSitemapPrice(t *testing.T) {
	root := t.TempDir()
	dir := filepath.Join(root, "softmap")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	raw := "https://fixture.invalid/товар"
	encoded := "https://fixture.invalid/%D1%82%D0%BE%D0%B2%D0%B0%D1%80"
	if escapedURL(raw) != escapedURL(encoded) {
		t.Fatalf("URL encodings differ: %s vs %s", escapedURL(raw), escapedURL(encoded))
	}
	if escapedURL("https://fixture.invalid/a%2Fb") == escapedURL("https://fixture.invalid/a/b") {
		t.Fatal("merged distinct paths")
	}
	r := register{}
	r.add("softmap", "вариант", raw).Sitemap = true
	if err := os.WriteFile(filepath.Join(dir, "offers.jsonl"), []byte(`{"source":"softmap","sku":"TEST","url":"`+encoded+`","price_minor":12300}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := r.prices(root, "softmap"); err != nil {
		t.Fatal(err)
	}
	got := r["softmap|вариант|"+raw]
	if got == nil || got.Offer == nil || got.Offer.PriceMinor != 12300 || len(r) != 1 {
		t.Fatalf("incorrect price reconciliation: %+v, records=%d", got, len(r))
	}
}
