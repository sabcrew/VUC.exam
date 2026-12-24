exports.handler = async (event) => {
  const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  try {
    const token = process.env.AIRTABLE_TOKEN;
    const baseId = process.env.AIRTABLE_BASE_ID;
    const tableId = process.env.AIRTABLE_TABLE_ID;
    if (!token || !baseId || !tableId) throw new Error("Server environment is not configured");
    const data = JSON.parse(event.body || "{}");
    const nickname = String(data.nickname || "").trim();
    const total = Number(data.total);
    const correct = Number(data.correct);
    if (!nickname || nickname.length > 50 || total !== 50 || !Number.isInteger(correct) || correct < 0 || correct > 50) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid exam result" }) };
    }
    const percent = Math.round(correct / total * 100);
    const fields = {
      "fldQoZPjJqOG4DvJk": nickname,
      "fldHL4qif6ulK5KGT": new Date().toISOString(),
      "fld9R9nuWgtEuZNlm": "Смешанный",
      "fldMJFbdTXeoo7xXo": total,
      "fldmep4kuEo3jYjKy": correct,
      "fldRNUj0SQ9boOuEE": total - correct,
      "fldMPAQf3aCSDiHmn": percent / 100,
      "fldirE5AdADNfgVv7": percent >= 80 ? "Сдал" : "Не сдал",
      "fldxmZIO95ANwZzDn": "Продолжительность: " + String(data.elapsed || "не указана").slice(0, 20)
    };
    const response = await fetch("https://api.airtable.com/v0/" + encodeURIComponent(baseId) + "/" + encodeURIComponent(tableId), {
      method: "POST",
      headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ records: [{ fields }] })
    });
    const result = await response.json();
    if (!response.ok) {
      return { statusCode: 502, headers, body: JSON.stringify({ error: "Airtable rejected the record", details: "Airtable API HTTP " + response.status + " (" + (result.error?.type || "unknown") + "): " + (result.error?.message || "Unknown Airtable error") }) };
    }
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, recordId: result.records?.[0]?.id }) };
  } catch (error) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: error.message || "Internal error" }) };
  }
};
