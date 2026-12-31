import { Post } from "./components/CreatePost";
import FeedClient from "./components/FeedClient";

export const dynamic = "force-dynamic";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const SSR_FETCH_TIMEOUT_MS = 4000;

async function fetchInitialPosts(): Promise<Post[] | null> {
  if (!API_URL) return null;

  try {
    const response = await fetch(`${API_URL}/posts`, {
      cache: "no-store",
      signal: AbortSignal.timeout(SSR_FETCH_TIMEOUT_MS),
    });

    if (!response.ok) return null;

    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as Post[]) : [];
  } catch {
    return null;
  }
}

export default async function Home() {
  const initialPosts = await fetchInitialPosts();
  return <FeedClient initialPosts={initialPosts} />;
}
