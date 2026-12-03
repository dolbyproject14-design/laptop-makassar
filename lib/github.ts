// lib/github.ts

const REPO_OWNER = "dolbyproject14-design";
const REPO_NAME = "laptop-makassar";
const API_BASE = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}`;

const getHeaders = (token: string) => ({
  Accept: "application/vnd.github+json",
  Authorization: `Bearer ${token}`,
  "X-GitHub-Api-Version": "2022-11-28",
});

const encodeBase64 = (str: string) => window.btoa(unescape(encodeURIComponent(str)));
const decodeBase64 = (str: string) => decodeURIComponent(escape(window.atob(str.replace(/\s/g, ""))));

async function getApiError(response: Response) {
  const body = await response.text();
  let message = body;

  try {
    const data = JSON.parse(body) as { message?: unknown };
    if (typeof data.message === "string") message = data.message;
  } catch {
    // Keep the response text when GitHub does not return JSON.
  }

  return `GitHub API (${response.status}): ${message || response.statusText}`;
}

export async function getFileFromGitHub<T>(
  token: string,
  filePath: string
): Promise<{ data: T; sha: string }> {
  const res = await fetch(`${API_BASE}/contents/${filePath}?ref=main`, {
    headers: getHeaders(token),
  });
  if (!res.ok) throw new Error(await getApiError(res));

  const data = await res.json();
  return {
    data: JSON.parse(decodeBase64(data.content)) as T,
    sha: data.sha,
  };
}

export async function saveFileToGitHub(
  token: string,
  filePath: string,
  content: unknown[],
  sha: string,
  message: string
) {
  const res = await fetch(`${API_BASE}/contents/${filePath}`, {
    method: "PUT",
    headers: {
      ...getHeaders(token),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      content: encodeBase64(JSON.stringify(content, null, 2)),
      sha,
      branch: "main",
    }),
  });
  if (!res.ok) throw new Error(await getApiError(res));
  return res.json();
}

const imageExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function fileToBase64(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }

  return window.btoa(binary);
}

export async function uploadImageToGitHub(token: string, file: File) {
  const extension = imageExtensions[file.type];
  if (!extension) {
    throw new Error("Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP.");
  }
  if (file.size === 0) {
    throw new Error("File gambar kosong.");
  }
  if (file.size > 100 * 1024 * 1024) {
    throw new Error("Ukuran gambar melebihi batas GitHub (100 MB).");
  }

  const fileName = `img-${Date.now()}.${extension}`;
  const res = await fetch(
    `${API_BASE}/contents/public/images/products/${fileName}`,
    {
      method: "PUT",
      headers: {
        ...getHeaders(token),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: `Upload foto: ${fileName}`,
        content: await fileToBase64(file),
        branch: "main",
      }),
    }
  );

  if (!res.ok) throw new Error(await getApiError(res));
  return `/images/products/${fileName}`;
}
