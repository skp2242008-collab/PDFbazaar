import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { ContactEnquiry } from "@/lib/models/ContactEnquiry";
import { enquiryUpdateSchema, objectIdSchema } from "@/lib/validators";
import { AppError, jsonError } from "@/lib/errors";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    objectIdSchema.parse(id);

    const body = await req.json();
    const { isRead } = enquiryUpdateSchema.parse(body);

    await connectDB();
    const updated = await ContactEnquiry.findByIdAndUpdate(
      id,
      { $set: { isRead } },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError("Enquiry not found", 404, "NOT_FOUND");
    }

    return NextResponse.json({ enquiry: updated });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    objectIdSchema.parse(id);

    await connectDB();
    const res = await ContactEnquiry.deleteOne({ _id: id });
    if (res.deletedCount === 0) {
      throw new AppError("Enquiry not found", 404, "NOT_FOUND");
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
