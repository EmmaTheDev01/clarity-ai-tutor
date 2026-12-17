import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Button, Input, Label } from "@/components/ui-kit";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { Eye, EyeOff, X } from "lucide-react";

export const Route = createFileRoute("/register/teacher")({
  head: () => ({
    meta: [
      { title: "Teacher & Trainer Onboarding — Purelearn.ai" },
      { name: "description", content: "Register as a teacher or trainer and set up classrooms." },
    ],
  }),
  component: TeacherRegister,
});

const EDUCATOR_ROLES = [
  "Teacher / Lecturer",
  "Corporate / Technical Trainer",
  "University Professor",
  "Academic Tutor / Mentor",
  "Curriculum Designer",
];

const SUBJECT_OPTIONS = [
  "Mathematics & Calculus",
  "Machine Learning & AI",
  "Physics & Electromagnetism",
  "Organic Chemistry",
  "Molecular Biology",
  "Computer Science & Algorithms",
  "Data Science & Statistics",
  "Software Engineering",
];

function TeacherRegister() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [educatorType, setEducatorType] = useState(EDUCATOR_ROLES[0]);
  const [institution, setInstitution] = useState("");
  const [credentialId, setCredentialId] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [subjectPickerKey, setSubjectPickerKey] = useState(0);

  const handleAddSubject = (subject: string) => {
    if (!subject) return;
    setSelectedSubjects((prev) => (prev.includes(subject) ? prev : [...prev, subject]));
    // Reset select trigger placeholder after adding
    setSubjectPickerKey((k) => k + 1);
  };

  const handleRemoveSubject = (subject: string) => {
    setSelectedSubjects((prev) => prev.filter((item) => item !== subject));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password || !institution || !credentialId) return;

    try {
      // 1. Supabase Auth signup
      const { data } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name,
            role: "teacher",
            educator_type: educatorType,
          },
        },
      });

      if (data?.user) {
        // 2. Insert profile record
        await supabase.from("profiles").upsert({
          id: data.user.id,
          name,
          email,
          role: "teacher",
          approval_status: "pending",
          theme_preference: "light",
        });

        // 3. Log registration in audit logs
        await supabase.from("user_logs").insert({
          user_id: data.user.id,
          action_type: "teacher_onboarding_complete",
          details: `Completed ${educatorType} onboarding at ${institution} (Credential ID: ${credentialId})`,
        });
      }
    } catch (err) {
      console.warn("Teacher DB signup integration warning:", err);
    }

    // Direct local state fallbacks
    localStorage.setItem(
      "user_profile",
      JSON.stringify({
        name,
        email,
        role: "teacher",
        educatorType,
        institution,
        credentialId,
        subjects: selectedSubjects,
      }),
    );

    navigate({ to: "/teacher" as any });
  };

  const availableSubjects = SUBJECT_OPTIONS.filter((s) => !selectedSubjects.includes(s));

  return (
    <AuthShell
      title="Create Educator Profile"
      subtitle="Verify your credentials as a teacher or trainer to build classrooms."
      footer={
        <>
          Already have an account?{" "}
          <Link
            to="/auth/sign-in"
            className="font-medium text-foreground underline underline-offset-2"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form className="space-y-6" onSubmit={handleSubmit}>
        {/* Core Credentials */}
        <div className="space-y-4">
          <div>
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              placeholder="Dr. Sarah Adeyemi"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="email">Work Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="s.adeyemi@school.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Institutional Affiliation & Role */}
        <div className="border-t border-border pt-4 space-y-4">
          <div>
            <Label htmlFor="educator-type">Role / Track</Label>
            <Select value={educatorType} onValueChange={setEducatorType}>
              <SelectTrigger id="educator-type" className="h-10 bg-background">
                <SelectValue placeholder="Select your role" />
              </SelectTrigger>
              <SelectContent>
                {EDUCATOR_ROLES.map((roleOption) => (
                  <SelectItem key={roleOption} value={roleOption}>
                    {roleOption}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="institution">Institution / Organization</Label>
            <Input
              id="institution"
              placeholder="University of Rwanda"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="credential">Academic Credential / Badge ID</Label>
            <Input
              id="credential"
              placeholder="EDU-8902-UR"
              value={credentialId}
              onChange={(e) => setCredentialId(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Areas of Expertise (Select UI) */}
        <div className="border-t border-border pt-4 space-y-3">
          <div>
            <Label htmlFor="subjects-select">Subjects of Expertise</Label>
            <p className="text-[11px] text-muted-foreground mb-2">
              Choose one or more subjects you teach or train.
            </p>
            <Select
              key={subjectPickerKey}
              onValueChange={handleAddSubject}
              disabled={availableSubjects.length === 0}
            >
              <SelectTrigger id="subjects-select" className="h-10 bg-background">
                <SelectValue
                  placeholder={
                    availableSubjects.length === 0
                      ? "All subjects selected"
                      : "Select a subject..."
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {availableSubjects.map((subject) => (
                  <SelectItem key={subject} value={subject}>
                    {subject}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedSubjects.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {selectedSubjects.map((subject) => (
                <span
                  key={subject}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-elevated px-3 py-1 text-xs font-medium text-foreground"
                >
                  <span>{subject}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSubject(subject)}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={`Remove ${subject}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <Button type="submit" size="lg" className="w-full">
          Complete Educator Profile
        </Button>
      </form>
    </AuthShell>
  );
}
