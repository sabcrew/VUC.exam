exports.handler = async (event) => {
  const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" };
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
      "Ник военнослужащего": nickname,
      "Дата экзамена": new Date().toISOString(),
      "Раздел": "Смешанный",
      "Всего вопросов": total,
      "Правильных ответов": correct,
      "Неправильных ответов": total - correct,
      "Процент": percent / 100,
      "Итог": percent >= 80 ? "Сдал" : "Не сдал",
      "Комментарий": "Продолжительность: " + String(data.elapsed || "не указана").slice(0, 20)
    };
    const response = await fetch("https://api.airtable.com/v0/" + encodeURIComponent(baseId) + "/" + encodeURIComponent(tableId), {
      method: "POST",
      headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ records: [{ fields }] })
    });
    const result = await response.json();
    if (!response.ok) {
      return { statusCode: 502, headers, body: JSON.stringify({ error: "Airtable rejected the record", details: result.error?.message || "Unknown Airtable error" }) };
    }
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, recordId: result.records?.[0]?.id }) };
  } catch (error) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: error.message || "Internal error" }) };
  }
};
