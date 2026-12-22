import { createFileRoute, Link } from "@tanstack/react-router";

import { Card } from "@/components/ui-kit";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: "Terms of Service — purelearn.ai" }] }),
  component: TermsPage,
});

function TermsPage() {
  const sections = [
    {
      title: "1. Agreement to Terms, Operator & Data Controller",
      importantNote:
        "IMPORTANT OPERATOR & DATA CONTROLLER NOTICE: PURELEARN.AI IS OWNED AND OPERATED BY VIGILANCE LTD, WHICH IS AUTHORIZED TO ACT AS DATA CONTROLLER UNDER THE SUPERVISION OF THE DATA PROTECTION OFFICER (DPO) IN ACCORDANCE WITH APPLICABLE DATA PROTECTION LAWS.",
      paragraphs: [
        "Welcome to purelearn.ai (referred to as the 'Platform', 'we', 'us', or 'our'), a product owned and operated by Vigilance Ltd. By accessing our website, mobile applications, or services, you agree to comply with and be bound by these Terms of Service. These terms form a binding legal agreement between you and Vigilance Ltd. If you do not agree with any part of these terms, you are prohibited from using the Platform.",
        "Vigilance Ltd is authorized to control and process personal and educational data under the oversight of its designated Data Protection Officer (DPO) and in compliance with Law No. 058/2021 of 13/10/2021 relating to the Protection of Personal Data and Privacy (Republic of Rwanda), overseen by the National Cyber Security Authority (NCSA) Data Protection and Privacy Office (DPO), as well as the EU General Data Protection Regulation (GDPR) where applicable.",
        "We reserve the right to review, update, or modify these Terms at any time without prior individual notice. Your continued utilization of our resources following the posting of modifications indicates your active acknowledgment and acceptance of the revised Terms."
      ]
    },
    {
      title: "2. Description of Socratic STEM Services",
      paragraphs: [
        "purelearn.ai provides specialized, Socratic-styled artificial intelligence tutoring software designed for mathematics and STEM learning. Our AI tutor acts as a cognitive guide, utilizing prompting techniques that identify conceptual blindspots and offer incremental hints. The service is tailored to facilitate learning masteries rather than automating homework answers.",
        "Under no circumstances is the Platform intended to serve as a tool for academic dishonesty or direct plagiarism. The AI is structurally constrained from outputting complete, copy-pasteable solutions. By using our tools, you agree to engage with the hints in good faith to solve your problems independently."
      ]
    },
    {
      title: "3. Account Registration & Credential Security",
      paragraphs: [
        "To utilize the full features of purelearn.ai, you must create a secure user account. You agree to provide accurate, current, and complete registration information and to maintain the absolute security of your login credentials. You are entirely responsible for all activities that occur under your user account.",
        "If you suspect any unauthorized access, breach, or compromise of your credentials, you must notify purelearn.ai support immediately. We will not be held liable for any loss, breach, or damage arising from your failure to comply with these security obligations."
      ]
    },
    {
      title: "4. Educator Verification & Class Compliance",
      paragraphs: [
        "Educator profiles on purelearn.ai are subject to a rigorous moderation and approval process. Newly registered teacher accounts are placed in a 'pending' state and must be manually verified by our system administrators before unlocking active features. This step ensures that classroom creators are valid representatives of their declared academic institutions.",
        "If an educator account is rejected during this verification check, access to classroom tools, syllabus uploading, and student progress metrics will be strictly blocked. The Platform reserves the right to suspend or revoke verified educator privileges at any time if institutional credentials cannot be verified or are found to be fraudulent."
      ]
    },
    {
      title: "5. Intellectual Property & Document Uploads",
      paragraphs: [
        "Users may upload learning materials, syllabi, and reference files to build localized Socratic contexts. By uploading any document, you represent and warrant that you possess all necessary copyright permissions and rights. You retain ownership of all intellectual property rights in your uploaded materials.",
        "By uploading files, you grant purelearn.ai a limited, non-exclusive, royalty-free license to parse, index, and process your documents solely for the purpose of serving your Socratic tutoring sessions. We do not sell, distribute, or share your documents with third parties without your explicit consent."
      ]
    },
    {
      title: "6. Billing, Payments & Dynamic Seats",
      paragraphs: [
        "Subscriptions to purelearn.ai are billed in advance on a recurring monthly or annual cycle. Educator plans utilize an interactive seat slider model where the billing rate is calculated based on the total active classroom seats selected. All transactions are securely processed through Stripe, and we do not store raw credit card details.",
        "You may upgrade, downgrade, or cancel your seat volume at any time. Downgrading seat counts will apply changes at the end of the current billing cycle, and no partial refunds will be provided for mid-month adjustments. It is the responsibility of the account administrator to manage seat allocations."
      ]
    },
    {
      title: "7. Acceptable Use & Academic Integrity",
      paragraphs: [
        "You agree to use purelearn.ai strictly for lawful, educational purposes. You are prohibited from using the Platform to reverse-engineer prompting rules, bypass AI safety filters, or scrape contents in bulk. Any attempts to inject malicious instructions or disrupt service performance will result in immediate account termination.",
        "We maintain a zero-tolerance policy for academic dishonesty. The Platform is designed as an interactive study companion; using our tools to bypass learning milestones or cheat on live evaluations violates our core educational values and terms of use."
      ]
    },
    {
      title: "8. Disclaimer of Warranties & Limitation of Liability",
      importantNote:
        "IMPORTANT NOTICE: THE PLATFORM AND ALL AI-GENERATED TUTORING, QUIZZES, FLASHCARDS, AUDIO NOTES, AND SCRATCHPAD HINTS ARE PROVIDED 'AS IS' AND 'AS AVAILABLE' WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED. TO THE MAXIMUM EXTENT PERMITTED BY LAW, PURELEARN.AI SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING LOSS OF GRADES, ACADEMIC STANDING, OR DATA.",
      paragraphs: [
        "We make no warranties or representations regarding the absolute accuracy, completeness, or reliability of AI-generated responses. Socratic interactions are educational aids, and you assume full responsibility for verifying mathematical calculations, code, and source citations prior to academic or professional submission."
      ]
    },
    {
      title: "9. Indemnification",
      paragraphs: [
        "You agree to defend, indemnify, and hold harmless purelearn.ai and its licensors from and against any and all claims, damages, obligations, losses, liabilities, costs, or debt, and expenses arising from your use of the services. This includes any terms violations, copyright infringements in your uploaded files, or academic policy violations.",
        "Your indemnification obligation will survive the termination of your purelearn.ai account or your cessation of use of the service. We reserve the right to assume the exclusive defense and control of any matter otherwise subject to indemnification by you."
      ]
    },
    {
      title: "10. Governing Law, Data Protection Law & Dispute Resolution",
      importantNote:
        "IMPORTANT GOVERNING LAW & ARBITRATION NOTICE: THESE TERMS ARE GOVERNED BY THE LAWS OF THE REPUBLIC OF RWANDA, INCLUDING LAW NO. 058/2021 OF 13/10/2021 RELATING TO THE PROTECTION OF PERSONAL DATA AND PRIVACY. EXCEPT WHERE PROHIBITED BY APPLICABLE CONSUMER PROTECTION LAW, DISPUTES SHALL BE RESOLVED ON AN INDIVIDUAL BASIS AND NOT AS A CLASS-ACTION OR REPRESENTATIVE PROCEEDING.",
      paragraphs: [
        "These Terms of Service shall be governed by and construed in accordance with the laws of the Republic of Rwanda, where Vigilance Ltd is registered and operates, without regard to conflict of law provisions. All personal data processing conducted by Vigilance Ltd on behalf of purelearn.ai complies with Law No. 058/2021 of 13/10/2021 relating to the Protection of Personal Data and Privacy under the authority of the Data Protection and Privacy Office (DPO / NCSA), alongside applicable international data protection frameworks.",
        "Before initiating formal legal proceedings, you agree to contact Vigilance Ltd in good faith to attempt an informal resolution within thirty (30) days. Exclusive jurisdiction for unresolved disputes shall lie with the competent courts of Kigali, Republic of Rwanda, except where mandatory local consumer protection laws provide otherwise."
      ]
    },
    {
      title: "11. AI Outputs, Voice Input & Scratchpad Disclaimers",
      importantNote:
        "IMPORTANT ACADEMIC NOTICE: AI TUTORING RESPONSES, HANDWRITING RECOGNITION, VOICE TRANSCRIPTIONS, AND GENERATED QUIZZES MAY OCCASIONALLY CONTAIN ERRORS OR OMISSIONS. ALWAYS CROSS-CHECK CRITICAL FORMULAS, MEDICAL, LEGAL, OR ENGINEERING CALCULATIONS AGAINST AUTHORITATIVE TEXTBOOKS AND INSTRUCTORS.",
      paragraphs: [
        "PureLearn provides multimodal learning aids including Socratic chat, spoken audio breakdowns, voice prompting, and Tablet Scratchpad AI vision analysis. These features are designed strictly for educational guidance and must not be relied upon as professional medical, legal, financial, or safety-critical engineering advice."
      ]
    },
    {
      title: "12. Promotional Free Access, Local Currency & Exchange Rates",
      importantNote:
        "IMPORTANT PRICING NOTICE: PROMOTIONAL FREE ACCESS TO PRO FEATURES MAY BE MODIFIED OR CONCLUDED AT ANY TIME WITH REASONABLE ADVANCE NOTICE. LOCAL CURRENCY PRICES ARE DISPLAYED USING LIVE EXCHANGE RATES FOR CONVENIENCE; FINAL SETTLEMENT AMOUNTS MAY VARY SLIGHTLY BASED ON YOUR PAYMENT PROVIDER'S CONVERSION RATE.",
      paragraphs: [
        "From time to time, purelearn.ai may unlock Pro features at no charge without requiring an active subscription. When paid plans are active, prices may be presented in your local currency based on your approximate region and current foreign exchange rates. Applicable local taxes or bank conversion fees remain the responsibility of the subscriber."
      ]
    },
    {
      title: "13. Mobile Applications (iOS & Android)",
      paragraphs: [
        "When you access purelearn.ai via our iOS or Android mobile applications, you also agree to comply with the applicable terms of the Apple App Store or Google Play Store. Neither Apple Inc. nor Google LLC is responsible for providing maintenance, support, or warranty services for the purelearn.ai mobile applications."
      ]
    },
    {
      title: "14. Suspension, Termination & Survival",
      importantNote:
        "IMPORTANT TERMINATION NOTICE: VIOLATIONS OF ACCEPTABLE USE, ATTEMPTS TO INJECT MALICIOUS CODE, OR UNAUTHORIZED SCRAPING MAY RESULT IN IMMEDIATE ACCOUNT SUSPENSION OR PERMANENT TERMINATION WITHOUT PRIOR NOTICE.",
      paragraphs: [
        "You may terminate your account at any time from Settings → Danger Zone. Upon termination, your right to access the Platform ceases immediately, while provisions relating to intellectual property, disclaimers, indemnification, and limitation of liability remain in full force."
      ]
    },
    {
      title: "15. Severability, Entire Agreement & Contact",
      paragraphs: [
        "If any provision of these Terms is held invalid or unenforceable, the remaining provisions shall remain in full force and effect. These Terms, together with our Privacy Policy and GDPR Compliance Notice, constitute the entire agreement between you and purelearn.ai.",
        "For legal notices or questions regarding these Terms, contact us through our Contact page or at legal@purelearn.ai."
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="bg-background/85 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link to="/" className="text-xl font-bold tracking-wider text-foreground flex items-center gap-2 font-serif">
            <img src="/logo.png" alt="purelearn.ai Logo" className="h-9 w-auto sm:h-11" />
          </Link>
          <Link to="/auth/sign-in" className="text-sm font-semibold px-4 py-2 rounded-full border border-border hover:bg-muted transition">
            Sign In
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl bg-gradient-to-r from-foreground via-foreground/90 to-primary bg-clip-text text-transparent">
            Terms of Service
          </h1>
          <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
            Please read these terms carefully before utilizing our Socratic learning environment.
          </p>
        </div>

        <p className="mb-10 text-xs font-semibold tracking-wide text-foreground leading-relaxed uppercase">
          IMPORTANT LEGAL NOTICE: PURELEARN.AI IS OPERATED UNDER VIGILANCE LTD, AN AUTHORIZED DATA CONTROLLER REGULATED BY THE DATA PROTECTION OFFICE (DPO) UNDER LAW NO. 058/2021 OF 13/10/2021 RELATING TO THE PROTECTION OF PERSONAL DATA AND PRIVACY. BY ACCESSING OR USING PURELEARN.AI (WEB, DESKTOP, OR MOBILE APPS), YOU AGREE TO BE BOUND BY THESE TERMS OF SERVICE. IF YOU DO NOT AGREE, PLEASE DO NOT USE THE PLATFORM.
        </p>

        <div className="space-y-8">
          {sections.map((sec, idx) => (
            <Card key={idx} className="p-8 bg-elevated/10 border border-border/50 rounded-2xl space-y-4">
              <h3 className="text-base font-bold text-foreground">{sec.title}</h3>
              {"importantNote" in sec && sec.importantNote && (
                <p className="text-xs font-semibold tracking-wide text-foreground leading-relaxed uppercase">
                  {sec.importantNote}
                </p>
              )}
              {sec.paragraphs.map((p, pIdx) => (
                <p key={pIdx} className="text-sm text-muted-foreground leading-relaxed">
                  {p}
                </p>
              ))}
            </Card>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/80 bg-background/50">
        <div className="mx-auto max-w-3xl px-6 py-8 flex flex-col items-center justify-center gap-4 text-center text-sm text-muted-foreground">
          <img src="/logo.png" alt="purelearn.ai Logo" className="h-10 w-auto sm:h-12 opacity-70 hover:opacity-100 transition-opacity" />
          <p>© {new Date().getFullYear()} purelearn.ai. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
