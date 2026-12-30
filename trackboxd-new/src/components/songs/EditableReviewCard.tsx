"use client";
import { Post, fromEntry } from "../social/Post";
import { useAuth } from "@/contexts/AuthContext";
import React, { useState } from "react";
import { Edit, Trash, Heart } from "lucide-react";
import { Review } from "@/app/tracks/types";
import ReviewForm from "@/components/log/forms/ReviewForm";
import RatingStars from "@/components/RatingStars";

interface EditableReviewCardProps {
  review: Review;
  onEdit: (review: Review) => void;
  onDelete: (reviewId: string) => void;
}

const EditableReviewCard: React.FC<EditableReviewCardProps> = ({
  review,
  onEdit,
  onDelete,
}) => {
  const { user } = useAuth();
  const [isEditMode, setIsEditMode] = useState(false);

  const handleSave = (updatedReview: any) => {
    onEdit({
      ...review,
      ...updatedReview,
    });
    setIsEditMode(false);
  };

  if (isEditMode) {
    return (
      <div className="py-3 mb-4">
        <ReviewForm
          onClose={() => setIsEditMode(false)}
          onSave={handleSave}
          initialReview={{
            id: review.id,
            rating: review.rating,
            text: review.text,
            isPublic: review.is_public,
            track: {
              id: review.item.id,
              name: review.item.name,
              artist: review.item.artist,
              album: review.item.album,
              coverArt: review.item.cover_url,
            },
          }}
        />
      </div>
    );
  }

  if (!user) return null;
  const post = fromEntry({
    ...review,
    users: { id: user.id, name: user.name, image_url: user.image_url || "" },
  });
  return (
    <Post
      post={post}
      menu={
        <div className="flex gap-1">
          <button
            aria-label="Edit review"
            className="size-11 grid place-items-center"
            onClick={() => setIsEditMode(true)}
          >
            <Edit size={16} />
          </button>
          <button
            aria-label="Delete review"
            className="size-11 grid place-items-center"
            onClick={() => onDelete(review.id)}
          >
            <Trash size={16} />
          </button>
        </div>
      }
    />
  );
};
export default EditableReviewCard;
