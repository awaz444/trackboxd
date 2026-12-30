// EditableAnnotationCard.tsx
import { Post, fromEntry } from "../social/Post";
import { useAuth } from "@/contexts/AuthContext";
import React, { useState } from "react";
import { Edit, Trash, Clock, Heart, MessageCircle } from "lucide-react";
import { Annotation } from "@/app/tracks/types";
import AnnotationForm from "@/components/log/forms/AnnotationForm";

interface EditableAnnotationCardProps {
  annotation: Annotation;
  onEdit: (annotation: Annotation) => void;
  onDelete: (annotationId: string) => void;
}

const EditableAnnotationCard: React.FC<EditableAnnotationCardProps> = ({
  annotation,
  onEdit,
  onDelete,
}) => {
  const { user } = useAuth();
  const [isEditMode, setIsEditMode] = useState(false);

  const formatDuration = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  };

  const handleSave = (updatedAnnotation: any) => {
    onEdit({
      ...annotation,
      ...updatedAnnotation,
    });
    setIsEditMode(false);
  };

  if (isEditMode) {
    return (
      <div className="py-3 mb-4">
        <AnnotationForm
          onClose={() => setIsEditMode(false)}
          onSave={handleSave}
          initialAnnotation={{
            id: annotation.id,
            text: annotation.text,
            timestamp: annotation.timestamp,
            isPublic: annotation.is_public,
            track: {
              id: annotation.item.id,
              name: annotation.item.name,
              artist: annotation.item.artist,
              album: annotation.item.album,
              coverArt: annotation.item.cover_url,
            },
          }}
        />
      </div>
    );
  }

  if (!user) return null;
  const post = fromEntry({
    ...annotation,
    users: { id: user.id, name: user.name, image_url: user.image_url || "" },
  });
  return (
    <Post
      post={post}
      menu={
        <div className="flex gap-1">
          <button
            aria-label="Edit annotation"
            className="size-11 grid place-items-center"
            onClick={() => setIsEditMode(true)}
          >
            <Edit size={16} />
          </button>
          <button
            aria-label="Delete annotation"
            className="size-11 grid place-items-center"
            onClick={() => onDelete(annotation.id)}
          >
            <Trash size={16} />
          </button>
        </div>
      }
    />
  );
};
export default EditableAnnotationCard;
