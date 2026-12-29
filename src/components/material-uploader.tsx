import { useRef, useState } from "react";
import { CheckCircle2, FileText, Link, Loader2, Sparkles, Upload, XCircle } from "lucide-react";
import { Input } from "@/components/ui-kit";
import {
  LearningMaterial,
  detectMaterialType,
  getMaterialIcon,
  uploadLearningMaterial,
  type UploadProgressEvent,
} from "@/lib/learning-materials";
import { toast } from "sonner";

type MaterialUploaderProps = {
  compact?: boolean;
  onOptimisticStart?: (tempMaterial: LearningMaterial) => void;
  onOptimisticFail?: (tempId: string) => void;
  onUploaded?: (material: LearningMaterial, tempId?: string) => void;
};

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
};

type UploadTask = {
  id: string;
  name: string;
  percent: number;
  stage: UploadProgressEvent["stage"] | "error";
  label: string;
};

const getErrorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

export function MaterialUploader({
  compact = false,
  onOptimisticStart,
  onOptimisticFail,
  onUploaded,
}: MaterialUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const updateTask = (id: string, patch: Partial<UploadTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const uploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsUploading(true);
    setIsError(false);
    setMessage("");

    const initialTasks: UploadTask[] = files.map((f, idx) => ({
      id: `${Date.now()}_${idx}_${f.name}`,
      name: f.name,
      percent: 10,
      stage: "uploading",
      label: "Starting upload…",
    }));
    setTasks(initialTasks);

    const results = await Promise.allSettled(
      files.map((file, idx) => {
        const taskId = initialTasks[idx].id;
        const tempId = `temp_mat_${Date.now()}_${idx}`;
        const detectedType = detectMaterialType({ file });
        const optimisticMat: LearningMaterial = {
          id: tempId,
          title: (files.length === 1 ? title.trim() : "") || file.name,
          type: detectedType,
          size: formatSize(file.size),
          updated: "Uploading…",
          icon: getMaterialIcon(detectedType),
          content: `# ${file.name}\n\n*Parsing document in background…*`,
        };
        onOptimisticStart?.(optimisticMat);

        return uploadLearningMaterial({
          file,
          title: files.length === 1 ? title.trim() || undefined : undefined,
          onProgress: (ev) => {
            updateTask(taskId, {
              percent: ev.percent,
              stage: ev.stage,
              label: ev.label,
            });
          },
        }).then((material) => {
          updateTask(taskId, {
            percent: 100,
            stage: "ready",
            label: "Ready — AI notes enriching in background",
          });
          onUploaded?.(material, tempId);
          return material;
        }).catch((err) => {
          onOptimisticFail?.(tempId);
          updateTask(taskId, {
            percent: 100,
            stage: "error",
            label: getErrorMessage(err, "Upload failed"),
          });
          throw err;
        });
      }),
    );

    const succeeded = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.length - succeeded;

    if (succeeded > 0) {
      setTitle("");
      setIsError(false);
      setMessage(
        succeeded === 1
          ? "Uploaded and ready — AI study notes & flashcards are generating in the background."
          : `${succeeded} files uploaded in parallel — AI study notes are generating in the background.`,
      );
      if (failed === 0) {
        toast.success(
          succeeded === 1 ? "Document ready in library" : `${succeeded} documents ready in library`,
        );
      }
    }
    if (failed > 0) {
      setIsError(true);
      toast.error(`${failed} file(s) could not be uploaded.`);
    }

    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const addLinkMaterial = async () => {
    const trimmedLink = link.trim();
    if (!trimmedLink) {
      setIsError(true);
      setMessage("Paste a YouTube or web link first, or drop/choose files to upload.");
      toast.info("Paste a link first, or click Upload to choose files.");
      return;
    }

    if (!/^https?:\/\//i.test(trimmedLink)) {
      setIsError(true);
      setMessage("Please enter a valid link starting with https:// or http://.");
      toast.error("Please enter a valid link starting with https:// or http://.");
      return;
    }

    const taskId = `link_${Date.now()}`;
    setIsUploading(true);
    setIsError(false);
    setMessage("");
    setTasks([
      {
        id: taskId,
        name: title.trim() || trimmedLink,
        percent: 25,
        stage: "uploading",
        label: "Saving link…",
      },
    ]);

    const tempId = `temp_link_${Date.now()}`;
    const detectedType = detectMaterialType({ link: trimmedLink });
    onOptimisticStart?.({
      id: tempId,
      title: title.trim() || trimmedLink,
      type: detectedType,
      size: "Linked source",
      updated: "Saving…",
      url: trimmedLink,
      icon: getMaterialIcon(detectedType),
      content: `# ${title.trim() || trimmedLink}\n\n*Parsing link in background…*`,
    });

    try {
      const material = await uploadLearningMaterial({
        link: trimmedLink,
        title: title.trim() || undefined,
        onProgress: (ev) => {
          updateTask(taskId, {
            percent: ev.percent,
            stage: ev.stage,
            label: ev.label,
          });
        },
      });
      setLink("");
      setTitle("");
      setIsError(false);
      setMessage(`${material.title} is ready — AI study notes are enriching in the background.`);
      onUploaded?.(material, tempId);
    } catch (err: unknown) {
      onOptimisticFail?.(tempId);
      const errMsg = getErrorMessage(err, "Could not add this link yet.");
      updateTask(taskId, { percent: 100, stage: "error", label: errMsg });
      setIsError(true);
      setMessage(errMsg);
      toast.error(errMsg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      void uploadFiles(event.dataTransfer.files);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragOver(false);
      }}
      onDrop={handleDrop}
      className={
        compact
          ? "space-y-2"
          : `rounded-xl border border-dashed p-6 text-center transition-colors ${
              isDragOver
                ? "border-primary bg-primary/5"
                : "border-border bg-elevated hover:border-foreground/30"
            }`
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.ipynb,image/*,audio/*,video/*"
        onChange={(event) => {
          if (event.target.files && event.target.files.length > 0) {
            void uploadFiles(event.target.files);
          }
        }}
      />

      {!compact && (
        <>
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background">
            <Upload className="h-4.5 w-4.5 text-foreground" strokeWidth={1.75} />
          </div>
          <p className="mt-3 text-sm font-medium text-foreground">
            {isDragOver
              ? "Drop files to upload instantly"
              : "Drop files here or paste a link for instant AI study"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Multi-file parallel upload • PDF, Word, slides, Jupyter (.ipynb), images, audio, video, text, YouTube & web links
          </p>
        </>
      )}

      <div
        className={
          compact
            ? "space-y-2"
            : "mx-auto mt-4 grid max-w-2xl gap-2 sm:grid-cols-[1fr_1fr_auto_auto]"
        }
      >
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Optional title"
          className="text-xs"
        />
        <Input
          value={link}
          onChange={(event) => setLink(event.target.value)}
          placeholder="Paste YouTube or web link"
          className="text-xs"
          onKeyDown={(e) => {
            if (e.key === "Enter" && link.trim()) {
              e.preventDefault();
              void addLinkMaterial();
            }
          }}
        />
        <button
          type="button"
          onClick={() => void addLinkMaterial()}
          disabled={isUploading}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-60"
        >
          {isUploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Link className="h-3.5 w-3.5" />
          )}
          Add link
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {isUploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          Upload files
        </button>
      </div>

      {tasks.length > 0 && (
        <div className="mx-auto mt-4 max-w-2xl space-y-2 text-left">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="rounded-lg border border-border bg-background px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                  {task.stage === "ready" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : task.stage === "error" ? (
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-red-500" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate">{task.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                  {task.stage === "ready" && (
                    <Sparkles className="h-3 w-3 text-muted-foreground" />
                  )}
                  {task.label}
                </span>
              </div>
              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    task.stage === "error"
                      ? "bg-red-500"
                      : task.stage === "ready"
                        ? "bg-emerald-500"
                        : "bg-foreground"
                  }`}
                  style={{ width: `${task.percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {message && tasks.length === 0 && (
        <p className={`mt-2 text-[11px] font-medium ${isError ? "text-red-500" : "text-muted-foreground"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
