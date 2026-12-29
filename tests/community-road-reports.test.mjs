import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  validateReportLocation,
  calculateRoadMatchConfidence,
} from '../src/services/community/road-report-matching.service.js';
import {
  calculateReportTrustScore,
} from '../src/services/community/road-report-verification.service.js';
import {
  calculateRoadConditionScore,
} from '../src/services/community/road-condition-monitoring.service.js';
import {
  buildHazardPenaltyMap,
  buildCommunityRoadCostOverlay,
} from '../src/services/community/community-routing-integration.service.js';
import {
  computeExpirationDate,
} from '../src/services/community/report-expiration.service.js';
import {
  validatePhotoFile,
} from '../src/services/community/photo-storage.service.js';
import {
  communityReportCreateSchema,
  communityReportConfirmSchema,
} from '../src/lib/validators.js';
import { authorizeReviewer } from '../src/lib/auth.js';

describe('Task 13: Community Road Reports & Monitoring', () => {
  it('1. validates valid Chennai coordinates', () => {
    const res = validateReportLocation(13.0827, 80.2707);
    assert.equal(res.valid, true);
    assert.equal(res.latitude, 13.0827);
    assert.equal(res.longitude, 80.2707);
  });

  it('2. rejects out-of-range coordinates (NaN, >90, >180)', () => {
    assert.equal(validateReportLocation(Number.NaN, 80.27).valid, false);
    assert.equal(validateReportLocation(95, 80.27).valid, false);
    assert.equal(validateReportLocation(13.08, 190).valid, false);
  });

  it('3. computes road match confidence accurately within max distance', () => {
    assert.equal(calculateRoadMatchConfidence(0, 100), 1);
    assert.equal(calculateRoadMatchConfidence(50, 100), 0.6);
    assert.equal(calculateRoadMatchConfidence(100, 100), 0.2);
    assert.equal(calculateRoadMatchConfidence(150, 100), 0);
  });

  it('4. validates communityReportCreateSchema with valid payload', () => {
    const parsed = communityReportCreateSchema.safeParse({
      category: 'POTHOLE',
      severity: 'HIGH',
      title: 'Deep pothole near signal',
      description: 'Large pothole causing slow traffic on left lane.',
      latitude: 13.0418,
      longitude: 80.2341,
    });
    assert.equal(parsed.success, true);
  });

  it('5. rejects communityReportCreateSchema with empty description or invalid category', () => {
    const emptyDesc = communityReportCreateSchema.safeParse({
      category: 'POTHOLE',
      severity: 'HIGH',
      title: 'Test',
      description: '',
      latitude: 13.0418,
      longitude: 80.2341,
    });
    assert.equal(emptyDesc.success, false);

    const badCat = communityReportCreateSchema.safeParse({
      category: 'UNKNOWN_HAZARD',
      severity: 'HIGH',
      title: 'Test',
      description: 'Valid description text',
      latitude: 13.0418,
      longitude: 80.2341,
    });
    assert.equal(badCat.success, false);
  });

  it('6. validates communityReportConfirmSchema for STILL_PRESENT, RESOLVED, INCORRECT', () => {
    assert.equal(
      communityReportConfirmSchema.safeParse({ userId: 'u1', confirmationType: 'STILL_PRESENT' }).success,
      true
    );
    assert.equal(
      communityReportConfirmSchema.safeParse({ userId: 'u1', confirmationType: 'RESOLVED' }).success,
      true
    );
    assert.equal(
      communityReportConfirmSchema.safeParse({ userId: 'u1', confirmationType: 'INCORRECT' }).success,
      true
    );
    assert.equal(
      communityReportConfirmSchema.safeParse({ userId: 'u1', confirmationType: 'VERIFY_NOW' }).success,
      false
    );
  });

  it('7. validates photo MIME types and size limits', () => {
    assert.equal(validatePhotoFile({ mimeType: 'image/jpeg', sizeBytes: 1024 }).valid, true);
    assert.equal(validatePhotoFile({ mimeType: 'image/png', sizeBytes: 2048 }).valid, true);
    assert.equal(validatePhotoFile({ mimeType: 'image/webp', sizeBytes: 2048 }).valid, true);
    assert.equal(validatePhotoFile({ mimeType: 'application/pdf', sizeBytes: 1024 }).valid, false);
    assert.equal(
      validatePhotoFile({ mimeType: 'image/jpeg', sizeBytes: 10 * 1024 * 1024 }).valid,
      false
    );
  });

  it('8. authorizeReviewer rejects missing or wrong token and accepts valid REVIEWER_API_TOKEN', () => {
    const prev = process.env.REVIEWER_API_TOKEN;
    process.env.REVIEWER_API_TOKEN = 'test-secret-reviewer-token';

    try {
      const noHeader = authorizeReviewer({ headers: new Headers() });
      assert.equal(noHeader.authorized, false);

      const wrongHeader = authorizeReviewer({
        headers: new Headers({ 'x-reviewer-token': 'wrong-token' }),
      });
      assert.equal(wrongHeader.authorized, false);

      const validHeader = authorizeReviewer({
        headers: new Headers({ 'x-reviewer-token': 'test-secret-reviewer-token' }),
      });
      assert.equal(validHeader.authorized, true);
      assert.ok(validHeader.reviewerId);
    } finally {
      if (prev === undefined) {
        delete process.env.REVIEWER_API_TOKEN;
      } else {
        process.env.REVIEWER_API_TOKEN = prev;
      }
    }
  });

  it('9. calculates higher trust score for verified reports with STILL_PRESENT confirmations', () => {
    const base = {
      verificationStatus: 'PENDING',
      roadMatchConfidence: 0.9,
      photos: [],
    };
    const pendingScore = calculateReportTrustScore(base, []);
    const confirmedScore = calculateReportTrustScore(base, [
      { confirmationType: 'STILL_PRESENT', userId: 'u1' },
      { confirmationType: 'STILL_PRESENT', userId: 'u2' },
    ]);
    const verifiedScore = calculateReportTrustScore(
      { ...base, verificationStatus: 'VERIFIED', photos: [{ id: 'p1' }] },
      [{ confirmationType: 'STILL_PRESENT', userId: 'u1' }]
    );

    assert.ok(confirmedScore > pendingScore);
    assert.ok(verifiedScore > confirmedScore);
    assert.ok(verifiedScore <= 100);
  });

  it('10. reduces trust score when INCORRECT or RESOLVED confirmations accumulate', () => {
    const base = {
      verificationStatus: 'PENDING',
      roadMatchConfidence: 0.8,
      photos: [],
    };
    const neutral = calculateReportTrustScore(base, []);
    const disputed = calculateReportTrustScore(base, [
      { confirmationType: 'INCORRECT', userId: 'u1' },
      { confirmationType: 'INCORRECT', userId: 'u2' },
      { confirmationType: 'RESOLVED', userId: 'u3' },
    ]);
    assert.ok(disputed < neutral);
    assert.ok(disputed >= 0);
  });

  it('11. road condition score ignores PENDING, REJECTED, RESOLVED, and EXPIRED reports', () => {
    const now = new Date('2026-05-01T12:00:00Z');
    const result = calculateRoadConditionScore(
      [
        {
          category: 'POTHOLE',
          severity: 'CRITICAL',
          verificationStatus: 'PENDING',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
        {
          category: 'FLOODING',
          severity: 'CRITICAL',
          verificationStatus: 'REJECTED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
        {
          category: 'WATERLOGGING',
          severity: 'HIGH',
          verificationStatus: 'VERIFIED',
          reportStatus: 'RESOLVED',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
        {
          category: 'FALLEN_TREE',
          severity: 'HIGH',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-01T10:00:00Z'),
        },
      ],
      now
    );

    assert.equal(result.activeHazardCount, 0);
    assert.equal(result.conditionScore, 100);
  });

  it('12. road condition score deduplicates identical categories and takes worst severity', () => {
    const now = new Date('2026-05-01T12:00:00Z');
    const oneLow = calculateRoadConditionScore(
      [
        {
          category: 'POTHOLE',
          severity: 'LOW',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
      ],
      now
    );
    const twoSameCategory = calculateRoadConditionScore(
      [
        {
          category: 'POTHOLE',
          severity: 'LOW',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
        {
          category: 'POTHOLE',
          severity: 'LOW',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
      ],
      now
    );

    assert.equal(oneLow.activeHazardCount, 1);
    assert.equal(twoSameCategory.activeHazardCount, 2);
    assert.equal(twoSameCategory.deduplicatedCategories.length, 1);
    assert.equal(oneLow.conditionScore, twoSameCategory.conditionScore);
    assert.ok(oneLow.conditionScore < 100);
  });

  it('13. road condition score decreases more for CRITICAL flooding than LOW pothole', () => {
    const now = new Date('2026-05-01T12:00:00Z');
    const lowPothole = calculateRoadConditionScore(
      [
        {
          category: 'POTHOLE',
          severity: 'LOW',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
      ],
      now
    );
    const criticalFlood = calculateRoadConditionScore(
      [
        {
          category: 'FLOODING',
          severity: 'CRITICAL',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
      ],
      now
    );
    assert.ok(criticalFlood.conditionScore < lowPothole.conditionScore);
    assert.ok(criticalFlood.conditionScore >= 0);
  });

  it('14. computeExpirationDate returns shorter lifetime for WATERLOGGING than ROAD_CONSTRUCTION', () => {
    const base = new Date('2026-05-01T00:00:00Z');
    const waterExp = computeExpirationDate('WATERLOGGING', base);
    const constExp = computeExpirationDate('ROAD_CONSTRUCTION', base);
    assert.ok(waterExp instanceof Date);
    assert.ok(constExp instanceof Date);
    assert.ok(waterExp.getTime() < constExp.getTime());
  });

  it('15. buildHazardPenaltyMap ignores unverified, resolved, or expired reports', () => {
    const now = new Date('2026-05-01T12:00:00Z');
    const map = buildHazardPenaltyMap(
      [
        {
          id: 'r1',
          roadId: 'road-1',
          category: 'POTHOLE',
          severity: 'HIGH',
          verificationStatus: 'PENDING',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
        {
          id: 'r2',
          roadId: 'road-2',
          category: 'FLOODING',
          severity: 'CRITICAL',
          verificationStatus: 'VERIFIED',
          reportStatus: 'RESOLVED',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
        {
          id: 'r3',
          roadId: 'road-3',
          category: 'WATERLOGGING',
          severity: 'HIGH',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-01T11:00:00Z'),
        },
      ],
      now
    );
    assert.equal(map.size, 0);
  });

  it('16. buildHazardPenaltyMap uses maximum multiplier per roadId (no double-penalizing)', () => {
    const now = new Date('2026-05-01T12:00:00Z');
    const single = buildHazardPenaltyMap(
      [
        {
          id: 'r1',
          roadId: 'road-1',
          category: 'FLOODING',
          severity: 'CRITICAL',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
      ],
      now
    );
    const duplicate = buildHazardPenaltyMap(
      [
        {
          id: 'r1',
          roadId: 'road-1',
          category: 'FLOODING',
          severity: 'CRITICAL',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
        {
          id: 'r2',
          roadId: 'road-1',
          category: 'POTHOLE',
          severity: 'MODERATE',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
      ],
      now
    );

    assert.equal(single.get('road-1').multiplier, duplicate.get('road-1').multiplier);
    assert.ok(duplicate.get('road-1').multiplier > 1);
  });

  it('17. buildCommunityRoadCostOverlay applies multiplier without mutating baseGraph', () => {
    const now = new Date('2026-05-01T12:00:00Z');
    const baseGraph = {
      nodes: new Map([
        ['n1', { id: 'n1', latitude: 13.08, longitude: 80.27 }],
        ['n2', { id: 'n2', latitude: 13.09, longitude: 80.27 }],
      ]),
      adjacency: new Map([
        [
          'n1',
          [
            {
              roadId: 'road-a',
              toNodeId: 'n2',
              weight: 100,
              distanceMeters: 100,
              roadType: 'ARTERIAL',
            },
          ],
        ],
        ['n2', []],
      ]),
      nodeCount: 2,
      edgeCount: 1,
    };

    const overlay = buildCommunityRoadCostOverlay(
      baseGraph,
      [
        {
          id: 'rep-1',
          roadId: 'road-a',
          category: 'WATERLOGGING',
          severity: 'HIGH',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
      ],
      { now }
    );

    const baseEdge = baseGraph.adjacency.get('n1')[0];
    const overlayEdge = overlay.adjacency.get('n1')[0];

    assert.equal(baseEdge.weight, 100);
    assert.ok(overlayEdge.weight > 100);
    assert.equal(overlayEdge.distanceMeters, 100);
    assert.equal(overlayEdge.communityHazard.reportId, 'rep-1');
  });

  it('18. buildCommunityRoadCostOverlay leaves unaffected roads unchanged', () => {
    const now = new Date('2026-05-01T12:00:00Z');
    const baseGraph = {
      nodes: new Map([
        ['n1', { id: 'n1', latitude: 13.08, longitude: 80.27 }],
        ['n2', { id: 'n2', latitude: 13.09, longitude: 80.27 }],
      ]),
      adjacency: new Map([
        [
          'n1',
          [
            {
              roadId: 'road-clean',
              toNodeId: 'n2',
              weight: 250,
              distanceMeters: 250,
              roadType: 'LOCAL_STREET',
            },
          ],
        ],
        ['n2', []],
      ]),
      nodeCount: 2,
      edgeCount: 1,
    };

    const overlay = buildCommunityRoadCostOverlay(
      baseGraph,
      [
        {
          id: 'rep-other',
          roadId: 'road-other',
          category: 'FLOODING',
          severity: 'CRITICAL',
          verificationStatus: 'VERIFIED',
          reportStatus: 'OPEN',
          expiresAt: new Date('2026-05-02T12:00:00Z'),
        },
      ],
      { now }
    );

    const overlayEdge = overlay.adjacency.get('n1')[0];
    assert.equal(overlayEdge.weight, 250);
    assert.equal(overlayEdge.communityHazard, undefined);
  });

  it('19. buildCommunityRoadCostOverlay handles empty hazard list cleanly', () => {
    const baseGraph = {
      nodes: new Map([['n1', { id: 'n1' }]]),
      adjacency: new Map([['n1', [{ roadId: 'r1', toNodeId: 'n1', weight: 50 }]]]),
      nodeCount: 1,
      edgeCount: 1,
    };

    const overlay = buildCommunityRoadCostOverlay(baseGraph, []);
    assert.equal(overlay.adjacency.get('n1')[0].weight, 50);
  });

  it('20. road condition score handles empty reports array with perfect score 100', () => {
    const res = calculateRoadConditionScore([]);
    assert.equal(res.conditionScore, 100);
    assert.equal(res.activeHazardCount, 0);
  });

  it('21. validateReportLocation rejects boundary null/undefined values', () => {
    assert.equal(validateReportLocation(null, 80.27).valid, false);
    assert.equal(validateReportLocation(13.08, undefined).valid, false);
  });

  it('22. calculateRoadMatchConfidence rejects negative distances safely', () => {
    assert.equal(calculateRoadMatchConfidence(-5, 100), 0);
  });
});
