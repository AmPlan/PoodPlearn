import { NextRequest, NextResponse } from "next/server";

class JsonError extends Error {
    public status: number;
    public extra?: Record<string, unknown>;
    constructor(error: string, status: number, extra?: Record<string, unknown>) {
        super(error);
        this.status = status;
        this.extra = extra;
    }
}

export function withApiHandler(handler: (req: NextRequest, ...args: any[]) => Promise<Response>) {
    return async (req: NextRequest, ...args: any[]) => {
        try {
            const contentType = req.headers
                .get("content-type")
                ?.split(";", 1)[0]
                .trim()
                .toLowerCase();
            const hasJsonContentType =
                contentType === "application/json" || contentType?.endsWith("+json");

            if (
                req.method === "POST" &&
                (hasJsonContentType || (!contentType && req.body !== null))
            ) {
                try {
                    const body = await req.clone().text();
                    if (body.length > 0) {
                        JSON.parse(body);
                    }
                } catch (error) {
                    if (error instanceof SyntaxError) {
                        return NextResponse.json(
                            { error: "Request body must be valid JSON." },
                            { status: 400 }
                        );
                    }
                    throw error;
                }
            }

            return await handler(req, ...args);
        } catch (error) {
            if (error instanceof JsonError) {
                return NextResponse.json({ error: error.message, ...error.extra }, { status: error.status });
            }
            console.error('Unhandled API Error:', error);
            return NextResponse.json({ error: 'Internal server error'}, { status: 500 });
        }
    }
};