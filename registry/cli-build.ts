import { writeBuild } from "./write-build";

try { writeBuild(process.cwd(), "dist"); console.log("dist/ 만듦 (설정 파일 · index.html)"); }
catch (e) { console.error(String(e)); process.exit(1); }
