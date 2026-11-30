function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
    });
}

export function PostCard({ post }) {
    const publishedOn = post.publishedAt ? formatDate(post.publishedAt) : null;

    return (
        <li className="border-b border-gray-200 pb-4">
            <h2 className="text-xl font-semibold text-gray-900">{post.title}</h2>
            {(post.author || publishedOn) && (
                <p className="mt-1 text-sm text-gray-600">
                    {post.author && <span>By {post.author.displayName}</span>}
                    {post.author && publishedOn && <span aria-hidden="true"> · </span>}
                    {publishedOn && (
                        <time dateTime={post.publishedAt}>{publishedOn}</time>
                    )}
                </p>
            )}
            <p className="mt-1 text-gray-600 line-clamp-3">{post.body}</p>
        </li>
    );
}
