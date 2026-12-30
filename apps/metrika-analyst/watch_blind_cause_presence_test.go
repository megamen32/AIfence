package main

import (
	"maps"
	"slices"
	"testing"
)

func TestBlindCauseRulesRequireObservedMetrics(t *testing.T) {
	tests := []struct {
		cause        string
		changes      map[string]float64
		required     []string
		zeroMetric   string
		wantStrength float64
		wantUsed     []string
	}{
		{
			cause: "traffic_quality",
			changes: map[string]float64{
				"visits": 60, "bounce_rate": 50, "avg_visit_duration": -40, "orders": 5,
			},
			required:     []string{"visits", "bounce_rate", "avg_visit_duration", "orders"},
			zeroMetric:   "orders",
			wantStrength: 60,
			wantUsed:     []string{"visits", "bounce_rate", "avg_visit_duration", "orders"},
		},
		{
			cause: "masked_multi_cause_regression",
			changes: map[string]float64{
				"visits": 40, "checkouts": -30, "orders": -25, "bounce_rate": 10,
			},
			required:     []string{"visits", "checkouts", "orders", "bounce_rate"},
			zeroMetric:   "bounce_rate",
			wantStrength: 40,
			wantUsed:     []string{"visits", "cart_additions", "checkouts", "orders"},
		},
		{
			cause: "late_event_delivery",
			changes: map[string]float64{
				"checkouts": 5, "orders": -40,
			},
			required:     []string{"checkouts", "orders"},
			zeroMetric:   "checkouts",
			wantStrength: 40,
			wantUsed:     []string{"checkouts", "orders", "revenue"},
		},
	}
	for _, tt := range tests {
		t.Run(tt.cause, func(t *testing.T) {
			var rule *causeRule
			for i := range causeRules {
				if causeRules[i].cause == tt.cause {
					rule = &causeRules[i]
					break
				}
			}
			if rule == nil {
				t.Fatalf("cause rule %q is missing", tt.cause)
			}
			metrics := make(map[string]BlindCauseMetric, len(tt.changes))
			for name, change := range tt.changes {
				metrics[name] = BlindCauseMetric{MetricKey: name, ChangePct: change}
			}
			assertMatch := func(t *testing.T, input map[string]BlindCauseMetric) {
				t.Helper()
				strength, used := rule.match(input, 2)
				if strength != tt.wantStrength || !slices.Equal(used, tt.wantUsed) {
					t.Fatalf("match = (%v, %v), want (%v, %v)", strength, used, tt.wantStrength, tt.wantUsed)
				}
			}
			t.Run("complete_required_metrics", func(t *testing.T) {
				// Cart additions and revenue are optional supporting evidence.
				assertMatch(t, metrics)
			})
			t.Run("observed_zero_change", func(t *testing.T) {
				input := maps.Clone(metrics)
				m := input[tt.zeroMetric]
				m.ChangePct = 0
				input[tt.zeroMetric] = m
				assertMatch(t, input)
			})
			for _, missing := range tt.required {
				t.Run("missing_"+missing, func(t *testing.T) {
					input := maps.Clone(metrics)
					delete(input, missing)
					strength, used := rule.match(input, 2)
					if strength != 0 || len(used) != 0 {
						t.Fatalf("unobserved %s produced cause %s: strength=%v evidence=%v", missing, tt.cause, strength, used)
					}
				})
			}
		})
	}
}
