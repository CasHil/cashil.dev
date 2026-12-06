// Prints CV download counts from Workers Analytics Engine.
//
//   CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_STATS_TOKEN=... pnpm run stats [days]
//
// The token needs only "Account Analytics: Read". Page views are in the
// Cloudflare dashboard under Web Analytics. See PRIVACY.md.

const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_STATS_TOKEN;
const days = Number.parseInt(process.argv[2] ?? "30", 10);

if (!account || !token || !Number.isInteger(days) || days < 1) {
  console.error("Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_STATS_TOKEN. Usage: pnpm run stats [days]");
  process.exit(1);
}

// blob1 file, blob2 language, blob3 referrer, blob4 country, blob5 device, blob6 visitor
const columns = { file: "blob1", referrer: "blob3", country: "blob4", device: "blob5", visitor: "blob6" };

async function query(sql) {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`,
    { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: sql },
  );
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return (await response.json()).data;
}

const where = `WHERE index1 = 'cv_download' AND timestamp > NOW() - INTERVAL '${days}' DAY`;

console.log(`CV downloads, last ${days} days\n`);
for (const [name, column] of Object.entries(columns)) {
  const rows = await query(
    `SELECT ${column} AS value, SUM(_sample_interval) AS downloads FROM cashil_dev ${where} GROUP BY value ORDER BY downloads DESC LIMIT 10`,
  );
  console.log(`By ${name}`);
  if (rows.length === 0) console.log("  (none)");
  for (const row of rows) console.log(`  ${String(row.downloads).padStart(5)}  ${row.value || "(unknown)"}`);
  console.log();
}
