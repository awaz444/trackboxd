import {createReader} from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { getRequestUser } from "@/lib/supabase/request-user";
import { getContentAccess } from "@/lib/supabase/content-access";
import { ensureMusic } from "@/lib/ensure-music";
import { revalidateItemPages } from "@/lib/revalidate";

export async function POST(req: NextRequest) {
    return handleAnnotationRequest(req, "POST");
}

export async function PUT(req: NextRequest) {
    return handleAnnotationRequest(req, "PUT");
}

export async function DELETE(req: NextRequest) {
    return handleAnnotationRequest(req, "DELETE");
}

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const annotationId = searchParams.get("id");
    const userId = searchParams.get("userId");
    const trackId = searchParams.get("trackId");

    if (annotationId) {
        try {
            const cookieStore = cookies();
            const supabase = createReader(cookieStore);

            const { data: annotation, error } = await supabase
                .from("annotations")
                .select("*")
                .eq("id", annotationId)
                .single();

            if (error) throw error;

            // A private annotation, or any annotation on a private profile the
            // viewer doesn't follow, is "not found" to everyone but its owner.
            const viewer = await getRequestUser(req);
            const access = await getContentAccess(supabase, annotation.user_id, viewer?.id);
            if (!access.isOwner && (!access.canView || !annotation.is_public)) {
                return NextResponse.json({ error: "Annotation not found" }, { status: 404 });
            }

            return NextResponse.json(annotation);
        } catch (error) {
            console.error("GET annotation error:", error);
            return NextResponse.json(
                { error: "Annotation not found" },
                { status: 404 }
            );
        }
    }

    if (userId && trackId) {
        try {
            const cookieStore = cookies();
            const supabase = createReader(cookieStore);

            const viewer = await getRequestUser(req);
            const access = await getContentAccess(supabase, userId, viewer?.id);
            if (!access.canView) {
                return NextResponse.json([]);
            }

            let query = supabase
                .from("annotations")
                .select("*")
                .match({ user_id: userId, track_id: trackId });
            if (!access.isOwner) {
                query = query.eq("is_public", true);
            }

            const { data: annotations, error } = await query;

            return NextResponse.json(annotations || []);
        } catch (error) {
            console.error("GET annotations error:", error);
            return NextResponse.json(
                { error: "Internal server error" },
                { status: 500 }
            );
        }
    }

    return NextResponse.json(
        {
            error: "Missing parameters. Provide either annotation id or user+track ids",
        },
        { status: 400 }
    );
}

async function handleAnnotationRequest(
    req: NextRequest,
    method: "POST" | "PUT" | "DELETE"
) {
    const cookieStore = cookies();
    const supabase = createClient(cookieStore);
    // Identity comes from the Bearer token or session cookie, never from the
    // body: a client-sent userId is ignored.
    const authUser = await getRequestUser(req);

    if (!authUser) {
        return NextResponse.json(
            { error: "Authentication required" },
            { status: 401 }
        );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
        return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    try {
        if (method === "POST") return createAnnotation(body, supabase, authUser.id);
        if (method === "PUT") return updateAnnotation(body, supabase, authUser.id);
        if (method === "DELETE") return deleteAnnotation(body, supabase, authUser.id);
    } catch (error) {
        console.error("Annotation API error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}

async function createAnnotation(body: any, supabase: any, userId: string) {
    const { trackId, timestamp, text: rawText, isPublic } = body;

    if (!trackId || timestamp === undefined || !rawText) {
        return NextResponse.json(
            { error: "Missing required fields: trackId, timestamp, text" },
            { status: 400 }
        );
    }

    if (timestamp < 0) {
        return NextResponse.json(
            { error: "Timestamp must be a positive number" },
            { status: 400 }
        );
    }

    // Clean and validate text
    const text = rawText.trim();
    if (text.length === 0) {
        return NextResponse.json(
            { error: "Annotation text cannot be empty" },
            { status: 400 }
        );
    }
    
    // Add minimum length validation (5 characters)
    if (text.length < 5) {
        return NextResponse.json(
            { error: "Annotation text must be at least 5 characters" },
            { status: 400 }
        );
    }

    try {
        await ensureMusic(trackId, "track");

        // Create annotation
        const { data: annotation, error: annotationError } = await supabase
            .from("annotations")
            .insert({
                user_id: userId,
                track_id: trackId,
                timestamp,
                text,
                is_public: isPublic !== false,
            })
            .select()
            .single();
        if (annotationError) throw annotationError;

        // Record activity
        const { error: activityError } = await supabase
            .from("activity")
            .insert({
                user_id: userId,
                action: "annotation",
                target_table: "annotation",  // Changed to target_table
                target_id: annotation.id
            });
        if (activityError) throw activityError;

        revalidateItemPages(trackId, [`/annotations/${annotation.id}`]);

        return NextResponse.json(annotation, { status: 201 });
    } catch (error) {
        console.error("Annotation creation error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}

async function updateAnnotation(body: any, supabase: any, userId: string) {
    const { annotationId, timestamp, text: rawText, isPublic } = body;
    if (!annotationId) {
        return NextResponse.json(
            { error: "Annotation ID is required" },
            { status: 400 }
        );
    }

    // Clean and validate text if provided
    let text = rawText;
    if (text !== undefined) {
        text = rawText.trim();
        if (text.length === 0) {
            return NextResponse.json(
                { error: "Annotation text cannot be empty" },
                { status: 400 }
            );
        }
        // Add minimum length validation (5 characters)
        if (text.length < 5) {
            return NextResponse.json(
                { error: "Annotation text must be at least 5 characters" },
                { status: 400 }
            );
        }
    }

    const { data: existingAnnotation, error: fetchError } = await supabase
        .from("annotations")
        .select("*")
        .eq("id", annotationId)
        .single();
    if (fetchError) throw fetchError;
    if (existingAnnotation.user_id !== userId) {
        return NextResponse.json(
            { error: "Unauthorized to update this annotation" },
            { status: 403 }
        );
    }

    const updateData: any = {};
    if (timestamp !== undefined) {
        if (timestamp < 0) {
            return NextResponse.json(
                { error: "Timestamp must be a positive number" },
                { status: 400 }
            );
        }
        updateData.timestamp = timestamp;
    }
    if (text !== undefined) updateData.text = text;
    if (isPublic !== undefined) updateData.is_public = isPublic;

    const { data: updatedAnnotation, error: updateError } = await supabase
        .from("annotations")
        .update(updateData)
        .eq("id", annotationId)
        .select()
        .single();
    if (updateError) throw updateError;

    // Record activity for update
    const { error: activityError } = await supabase
        .from("activity")
        .insert({
            user_id: userId,
            action: "annotation_update",
            target_table: "annotation", // Changed to target_table
            target_id: annotationId
        });

    if (activityError) {
        console.error("Activity creation error:", activityError);
    }

    revalidateItemPages(existingAnnotation.track_id, [`/annotations/${annotationId}`]);

    return NextResponse.json(updatedAnnotation);
}

async function deleteAnnotation(body: any, supabase: any, userId: string) {
    const { annotationId } = body;
    if (!annotationId) {
        return NextResponse.json(
            { error: "Annotation ID is required" },
            { status: 400 }
        );
    }

    // Fetch existing annotation for ownership & track
    const { data: existingAnnotation, error: fetchError } = await supabase
        .from("annotations")
        .select("track_id, user_id")
        .eq("id", annotationId)
        .single();
    if (fetchError) {
        return NextResponse.json(
            { error: "Annotation not found" },
            { status: 404 }
        );
    }
    if (existingAnnotation.user_id !== userId) {
        return NextResponse.json(
            { error: "Unauthorized to delete this annotation" },
            { status: 403 }
        );
    }

    // Delete activity first
    await supabase
        .from("activity")
        .delete()
        .eq("target_id", annotationId)
        .eq("target_table", "annotation");

    const { error: deleteError } = await supabase
        .from("annotations")
        .delete()
        .eq("id", annotationId);
    if (deleteError) throw deleteError;

    revalidateItemPages(existingAnnotation.track_id, [`/annotations/${annotationId}`]);

    return NextResponse.json({ success: true });
}
