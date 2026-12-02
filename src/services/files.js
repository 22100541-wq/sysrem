const name = "handong-attendance-evidence-v1";
export async function fileStore(action, key, value) {
  const db = await new Promise((resolve, reject) => {
    const q = indexedDB.open(name, 1);
    q.onupgradeneeded = () => q.result.createObjectStore("files");
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(Error("파일 저장소를 열지 못했습니다."));
  });
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
        "files",
        action === "get" ? "readonly" : "readwrite",
      ),
      s = tx.objectStore("files");
    const q =
      action === "get"
        ? s.get(key)
        : action === "clear"
          ? s.clear()
          : action === "delete"
            ? s.delete(key)
            : s.put(value, key);
    let result;
    q.onsuccess = () => (result = q.result);
    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(Error("파일 저장 작업에 실패했습니다."));
    };
  });
}
export async function inspect(file, pdfOnly = false) {
  if (!file || file.size <= 0 || file.size > 10485760)
    throw Error("파일은 0바이트보다 크고 10MB 이하여야 합니다.");
  if (!(pdfOnly ? /\.pdf$/i : /\.(pdf|jpe?g|png)$/i).test(file.name))
    throw Error("허용된 파일 확장자를 확인하세요.");
  const a = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const pdf = a[0] === 37 && a[1] === 80 && a[2] === 68 && a[3] === 70;
  const png = a[0] === 137 && a[1] === 80 && a[2] === 78 && a[3] === 71;
  const jpg = a[0] === 255 && a[1] === 216 && a[2] === 255;
  if (pdfOnly ? !pdf : !pdf && !png && !jpg)
    throw Error("파일 내용과 허용 형식이 일치하지 않습니다.");
  return pdf ? "application/pdf" : png ? "image/png" : "image/jpeg";
}
