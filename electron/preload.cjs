const { contextBridge } = require("electron");

const apiArg = process.argv.find((arg) => arg.startsWith("--api-url="));
const apiUrl = apiArg ? apiArg.slice("--api-url=".length) : "";

contextBridge.exposeInMainWorld("sanjuDesktop", {
  isDesktop: true,
  apiUrl
});
