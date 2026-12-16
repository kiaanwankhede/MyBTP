// server.js
const http = require("http");
const port = process.env.PORT || 8080;          // Cloud Foundry sets PORT

http.createServer((req, res) => {
  // VCAP_SERVICES holds the bound services' credentials; print only their names
  const services = JSON.parse(process.env.VCAP_SERVICES || "{}");
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end(`Hello from BTP. Bound services: ${Object.keys(services).join(", ") || "none"}\n`);
}).listen(port, () => console.log(`listening on ${port}`));
