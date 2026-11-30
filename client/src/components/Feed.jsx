import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PostCard } from "./PostCard";

const LOAD_ERROR_MESSAGE = "Could not load posts. Please try again later.";
const SKELETON_COUNT = 3;

// Placeholder cards shown while posts load. Decorative, so hidden from
// assistive tech; the wrapping status region carries the label instead.
function FeedSkeleton() {
    return (
        <div role="status" aria-label="Loading posts" className="space-y-6">
            {Array.from({ length: SKELETON_COUNT }, (_, i) => (
                <div key={i} aria-hidden="true" className="animate-pulse border-b border-gray-200 pb-4">
                    <div className="h-6 w-2/3 rounded bg-gray-200" />
                    <div className="mt-3 h-4 w-1/3 rounded bg-gray-200" />
                    <div className="mt-3 h-4 w-full rounded bg-gray-200" />
                    <div className="mt-2 h-4 w-5/6 rounded bg-gray-200" />
                </div>
            ))}
        </div>
    );
}

export function Feed() {
    // posts is only ever an array here; an error response never reaches it.
    const [state, setState] = useState({ status: "loading", posts: [] });

    useEffect(() => {
        let cancelled = false;

        fetch("/api/posts?page=1")
            .then(async (res) => {
                const data = await res.json();
                // An error body (for example a 500 when the database is
                // unreachable) has no posts array. Treat it as a failure.
                if (!res.ok || !Array.isArray(data?.posts)) {
                    throw new Error("Failed to load posts");
                }
                return data.posts;
            })
            .then((posts) => {
                if (!cancelled) setState({ status: "ready", posts });
            })
            .catch(() => {
                if (!cancelled) setState({ status: "error", posts: [] });
            });

        return () => {
            cancelled = true;
        };
    }, []);

    const { status, posts } = state;

    return (
        <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-6">Feed</h1>

            {status === "loading" && <FeedSkeleton />}

            {status === "error" && (
                <p role="alert" className="text-sm text-red-600">{LOAD_ERROR_MESSAGE}</p>
            )}

            {status === "ready" && posts.length === 0 && (
                <div className="text-center py-12">
                    <p className="text-gray-500">No posts available.</p>
                    <Link to="/write" className="text-indigo-600 underline">Write the first one</Link>
                </div>
            )}

            {status === "ready" && posts.length > 0 && (
                <ul className="space-y-6">
                    {posts.map((post) => (
                        <PostCard key={post.id} post={post} />
                    ))}
                </ul>
            )}
        </div>
    );
}
