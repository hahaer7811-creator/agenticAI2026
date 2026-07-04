function runAgent() {
  const apiKey = PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY');
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not set in Script Properties.');
  }
  const response = UrlFetchApp.fetch("https://api.openai.com/v1/chat/completions", {
    method: "post",
    contentType: "application/json",
    headers: { "Authorization": "Bearer " + apiKey },
    payload: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "앱스크립트가 뭔가요? 한 문장으로 설명해줘" }]
    }),
    muteHttpExceptions: true
  });
  const body = response.getContentText();
  if (response.getResponseCode() !== 200) {
    throw new Error("OpenAI API error (" + response.getResponseCode() + "): " + body);
  }
  Logger.log("응답: " + JSON.parse(body).choices[0].message.content);
}
