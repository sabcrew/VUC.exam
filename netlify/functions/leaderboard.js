exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store"
  };
  if (event.httpMethod !== "GET") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const token = process.env.AIRTABLE_TOKEN;
    const baseId = process.env.AIRTABLE_BASE_ID;
    const tableId = process.env.AIRTABLE_TABLE_ID;
    if (!token || !baseId || !tableId) throw new Error("Server environment is not configured");

    const allRecords = [];
    let offset = "";
    do {
      const params = new URLSearchParams();
      params.append("fields[]", "fldQoZPjJqOG4DvJk");
      params.append("fields[]", "fldMPAQf3aCSDiHmn");
      params.append("fields[]", "fldirE5AdADNfgVv7");
      params.append("fields[]", "fldHL4qif6ulK5KGT");
      params.set("returnFieldsByFieldId", "true");
      params.set("pageSize", "100");
      params.set("sort[0][field]", "fldMPAQf3aCSDiHmn");
      params.set("sort[0][direction]", "desc");
      if (offset) params.set("offset", offset);

      const response = await fetch(
        "https://api.airtable.com/v0/" + encodeURIComponent(baseId) + "/" +
        encodeURIComponent(tableId) + "?" + params.toString(),
        { headers: { "Authorization": "Bearer " + token } }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error("Airtable API HTTP " + response.status + " (" + (result.error?.type || "unknown") + "): " + (result.error?.message || "Airtable request failed"));
      }
      allRecords.push(...(result.records || []));
      offset = result.offset || "";
    } while (offset);

    // One public row per nickname: keep that student's best result.
    const bestByNickname = new Map();
    for (const record of allRecords) {
      const fields = record.fields || {};
      const nickname = String(fields["fldQoZPjJqOG4DvJk"] || "").trim();
      const rawPercent = Number(fields["fldMPAQf3aCSDiHmn"]);
      if (!nickname || !Number.isFinite(rawPercent)) continue;

      const percent = Math.max(0, Math.min(100, Math.round(rawPercent <= 1 ? rawPercent * 100 : rawPercent)));
      const date = fields["fldHL4qif6ulK5KGT"] || record.createdTime || "";
      const previous = bestByNickname.get(nickname);
      if (!previous || percent > previous.percent ||
          (percent === previous.percent && String(date) > String(previous.date))) {
        bestByNickname.set(nickname, {
          nickname,
          percent,
          status: percent >= 80 ? "Сдал" : "Не сдал",
          date
        });
      }
    }

    const ranking = [...bestByNickname.values()]
      .sort((a, b) => b.percent - a.percent || String(a.nickname).localeCompare(String(b.nickname), "ru"))
      .map((item, index) => ({ place: index + 1, ...item }));

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ranking })
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Не удалось загрузить рейтинг", details: String(error.message || "Unknown server error").slice(0, 240) })
    };
  }
};
