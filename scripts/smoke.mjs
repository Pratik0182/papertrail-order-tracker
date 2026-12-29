const BASE_URL = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

function assert(condition, message) {
  if (!condition) {
    throw new Error(`SMOKE FAIL: ${message}`);
  }
}

async function run() {
  console.log(`Running smoke tests against ${BASE_URL} ...`);

  // 1. Health endpoint
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert(healthRes.status === 200, `/api/health returned ${healthRes.status}`);
  const health = await healthRes.json();
  assert(health.ok === true && health.db === "connected", "Health check DB not connected");
  assert(health.orderCount >= 12, `Expected >=12 seeded orders, got ${health.orderCount}`);
  console.log(`PASS /api/health (${health.orderCount} orders, today=${health.appToday})`);

  // 2. HTML routes + security headers
  for (const route of ["/", "/track", "/orders/PT-1001"]) {
    const res = await fetch(`${BASE_URL}${route}`);
    assert(res.status === 200, `${route} returned ${res.status}`);
    assert(
      res.headers.get("x-content-type-options") === "nosniff",
      `Missing X-Content-Type-Options on ${route}`,
    );
    assert(
      res.headers.get("x-frame-options") === "DENY",
      `Missing X-Frame-Options on ${route}`,
    );
    assert(
      Boolean(res.headers.get("content-security-policy")),
      `Missing Content-Security-Policy on ${route}`,
    );
  }
  console.log("PASS page routes and security headers");

  // 3. Orders list & filters
  const lateRes = await fetch(`${BASE_URL}/api/orders?health=LATE_OR_AT_RISK`);
  assert(lateRes.status === 200, `/api/orders?health=LATE_OR_AT_RISK returned ${lateRes.status}`);
  const lateJson = await lateRes.json();
  assert(Array.isArray(lateJson.orders) && lateJson.orders.length > 0, "Expected late/at-risk orders");
  console.log(`PASS /api/orders filter (${lateJson.orders.length} late or at risk)`);

  // 4. Server-side rule enforcement on illegal transitions (non-mutating checks)
  const illegalCases = [
    {
      name: "advance delivered PT-1005",
      ref: "PT-1005",
      body: { action: "ADVANCE", actorName: "Smoke Test" },
      expectedStatus: 409,
    },
    {
      name: "hold delivered PT-1005",
      ref: "PT-1005",
      body: { action: "HOLD", actorName: "Smoke Test", reason: "Should fail" },
      expectedStatus: 409,
    },
    {
      name: "advance on-hold PT-1004",
      ref: "PT-1004",
      body: { action: "ADVANCE", actorName: "Smoke Test" },
      expectedStatus: 409,
    },
    {
      name: "hold PT-1003 without reason",
      ref: "PT-1003",
      body: { action: "HOLD", actorName: "Smoke Test", reason: "   " },
      expectedStatus: 400,
    },
    {
      name: "skip stage on PT-1003",
      ref: "PT-1003",
      body: { action: "ADVANCE", actorName: "Smoke Test", targetStage: "SUBMITTED" },
      expectedStatus: 409,
    },
  ];

  for (const tc of illegalCases) {
    const res = await fetch(`${BASE_URL}/api/orders/${tc.ref}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tc.body),
    });
    const text = await res.text();
    assert(
      res.status === tc.expectedStatus,
      `${tc.name}: expected ${tc.expectedStatus}, got ${res.status} (${text})`,
    );
    assert(
      !text.includes("\\n    at ") && !text.includes('"stack"'),
      `Possible stack trace leaked on ${tc.name}`,
    );
  }
  console.log("PASS illegal transition rejections");

  // 5. Customer lookup normalization & privacy check
  const messyRes = await fetch(`${BASE_URL}/api/customer/lookup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: "pt-1003", email: "Mei.Tanaka@Example.com " }),
  });
  assert(messyRes.status === 200, `Messy lookup PT-1003 returned ${messyRes.status}`);

  const holdLookupRes = await fetch(`${BASE_URL}/api/customer/lookup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: "PT-1004", email: "lucas.pereira@example.com" }),
  });
  assert(holdLookupRes.status === 200, `Lookup PT-1004 returned ${holdLookupRes.status}`);
  const holdText = await holdLookupRes.text();
  for (const forbidden of ["Passport scan unreadable", "holdReason", "heldFrom", "stageSince"]) {
    assert(!holdText.includes(forbidden), `Privacy leak: found "${forbidden}" in customer response`);
  }

  const mismatchRes = await fetch(`${BASE_URL}/api/customer/lookup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: "PT-1001", email: "wrong@example.com" }),
  });
  assert(mismatchRes.status === 404, `Mismatch lookup expected 404, got ${mismatchRes.status}`);
  console.log("PASS customer lookup normalization, privacy boundary, and mismatch handling");

  console.log("ALL SMOKE CHECKS PASSED.");
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
