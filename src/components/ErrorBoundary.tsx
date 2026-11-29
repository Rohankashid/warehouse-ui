import React from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "An unexpected rendering error occurred.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-muted/40 p-4">
          <Card className="max-w-md w-full">
            <CardHeader className="items-center text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-700 mb-2">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <CardTitle>Something went wrong</CardTitle>
              <CardDescription>{this.state.message}</CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <Button
                type="button"
                onClick={() => window.location.reload()}
              >
                <RotateCw className="h-4 w-4" />
                <span>Reload Application</span>
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
