import { CreatePostForm } from "@/components/posts/create-post-form";

export default function CreatePage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Create Post</h1>
        <p className="text-sm text-muted-foreground">
          Share text, images, videos, or audio with your followers.
        </p>
      </div>
      <CreatePostForm />
    </div>
  );
}

