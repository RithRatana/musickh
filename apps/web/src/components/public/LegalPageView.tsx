"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Copyright,
  FileCheck2,
  Mail,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useI18n } from "@/i18n/I18nProvider";

export type LegalDocSlug = "privacy" | "terms" | "copyright";

interface LegalArticle {
  id: string;
  titleKm: string;
  titleEn: string;
  paragraphsKm: string[];
  paragraphsEn: string[];
  bulletsKm?: string[];
  bulletsEn?: string[];
}

interface LegalDocSpec {
  slug: LegalDocSlug;
  icon: typeof ShieldCheck;
  badgeKm: string;
  badgeEn: string;
  titleKm: string;
  titleEn: string;
  summaryKm: string;
  summaryEn: string;
  updatedKm: string;
  updatedEn: string;
  articles: LegalArticle[];
}

const LEGAL_DOCS: Record<LegalDocSlug, LegalDocSpec> = {
  privacy: {
    slug: "privacy",
    icon: ShieldCheck,
    badgeKm: "ផ្លូវច្បាប់ · គោលការណ៍ឯកជនភាព",
    badgeEn: "Legal · Privacy Policy",
    titleKm: "គោលការណ៍ឯកជនភាព (Privacy Policy)",
    titleEn: "Privacy Policy",
    summaryKm:
      "របៀបដែល MusicKH AI ប្រមូល ប្រើប្រាស់ ការពារ និងរក្សាទុកព័ត៌មានគណនី រួមទាំងឯកសារអូឌីយ៉ូរបស់អ្នក។",
    summaryEn:
      "How MusicKH AI collects, uses, protects, and retains your account information and Studio audio uploads.",
    updatedKm: "ធ្វើបច្ចុប្បន្នភាពចុងក្រោយ៖ ធ្នូ ២០២៦",
    updatedEn: "Last updated: December 2026",
    articles: [
      {
        id: "data-collected",
        titleKm: "១. ព័ត៌មានដែលយើងប្រមូល",
        titleEn: "1. Information We Collect",
        paragraphsKm: [
          "នៅពេលអ្នកបង្កើតគណនី ឬប្រើប្រាស់ MusicKH AI Studio យើងប្រមូលតែព័ត៌មានចាំបាច់ដើម្បីដំណើរការសេវាកម្ម និងការពារគណនីរបស់អ្នកប៉ុណ្ណោះ។",
        ],
        paragraphsEn: [
          "When you register or use MusicKH AI Studio, we collect only the information necessary to operate the platform and keep your account secure.",
        ],
        bulletsKm: [
          "ព័ត៌មានគណនី៖ អ៊ីមែល ឈ្មោះបង្ហាញ ពាក្យសម្ងាត់ដែលបានអ៊ិនគ្រីប (Argon2/Bcrypt) និងភាសាដែលជ្រើសរើស។",
          "ទិន្នន័យការងារ Studio៖ ឯកសារអូឌីយ៉ូដែលអ្នក Upload, Prompt តន្ត្រី, ប្រវត្តិ Job និងសមតុល្យក្រេឌីត។",
          "កំណត់ហេតុសុវត្ថិភាព៖ ពេលវេលាចូលគណនី និងកំណត់ហេតុបច្ចេកទេសដើម្បីការពារការវាយប្រហារ និងការបំពាន។",
        ],
        bulletsEn: [
          "Account details: email address, display name, hashed password credentials, and language/theme preferences.",
          "Studio workspace data: uploaded audio files, generation prompts, job status records, and credit ledger entries.",
          "Security telemetry: session records and audit logs used to prevent unauthorized access and abuse.",
        ],
      },
      {
        id: "audio-privacy",
        titleKm: "២. ភាពឯកជននៃឯកសារអូឌីយ៉ូ និងបទចម្រៀង",
        titleEn: "2. Audio Uploads & Private Library",
        paragraphsKm: [
          "រាល់ឯកសារអូឌីយ៉ូដែលអ្នក Upload និងបទចម្រៀងដែលបានបង្កើតនៅក្នុង Studio ត្រូវបានរក្សាទុកជាឯកជនក្នុង Music Library របស់គណនីអ្នកផ្ទាល់ជាលំនាំដើម។",
          "យើងមិនលក់ទិន្នន័យផ្ទាល់ខ្លួនរបស់អ្នក ហើយមិនចែករំលែកបទចម្រៀងឯកជនរបស់អ្នកជាសាធារណៈដោយគ្មានការយល់ព្រមពីអ្នកឡើយ។",
        ],
        paragraphsEn: [
          "All audio files you upload and tracks you generate stay private inside your personal Studio Music Library by default.",
          "We never sell your personal information, and we never publish private tracks publicly without your explicit consent.",
        ],
      },
      {
        id: "cookies-security",
        titleKm: "៣. Cookies និងសុវត្ថិភាពសម័យប្រើប្រាស់",
        titleEn: "3. Cookies & Session Security",
        paragraphsKm: [
          "យើងប្រើប្រាស់ Cookies ដែលចាំបាច់សម្រាប់រក្សាភាសា (ខ្មែរ/អង់គ្លេស), រូបរាង (Dark/Light) និងសុវត្ថិភាពការចូលគណនី (HttpOnly Session & CSRF Protection)។",
        ],
        paragraphsEn: [
          "We use essential cookies to remember your language and theme settings and to maintain secure HttpOnly authenticated sessions with CSRF protection.",
        ],
      },
      {
        id: "retention-deletion",
        titleKm: "៤. ការរក្សាទុក និងការស្នើលុបទិន្នន័យ",
        titleEn: "4. Data Retention & Deletion Rights",
        paragraphsKm: [
          "អ្នកអាចលុបបទចម្រៀង គម្រោង ឬឯកសាររបស់អ្នកចេញពី Studio Library និង Trash បានគ្រប់ពេល។ សម្រាប់ការស្នើលុបគណនី និងទិន្នន័យទាំងស្រុង សូមទាក់ទង support@rithratana.com។",
        ],
        paragraphsEn: [
          "You can delete songs, projects, and uploaded files from your Studio Library and Trash at any time. To request full account deletion, email support@rithratana.com.",
        ],
      },
      {
        id: "processing-purposes",
        titleKm: "៥. គោលបំណងនៃការប្រើប្រាស់ព័ត៌មាន",
        titleEn: "5. How We Use Information",
        paragraphsKm: ["យើងប្រើព័ត៌មានដើម្បីបង្កើត និងគ្រប់គ្រងគណនី ដំណើរការសំណើបង្កើតតន្ត្រី ឬកែច្នៃអូឌីយ៉ូ ផ្ដល់ជំនួយ បង្កើនស្ថិរភាពសេវាកម្ម រកឃើញការបំពាន និងការពារសុវត្ថិភាពអ្នកប្រើប្រាស់។ យើងមិនប្រើមាតិកាឯកជនរបស់អ្នកសម្រាប់គោលបំណងមិនពាក់ព័ន្ធដោយគ្មានមូលដ្ឋានស្របច្បាប់ ឬការយល់ព្រមដែលច្បាប់តម្រូវឡើយ។"],
        paragraphsEn: ["We use information to administer accounts, process requested music and audio tasks, provide support, maintain service reliability, detect abuse, and protect users. We do not use private user content for unrelated purposes without an appropriate legal basis or consent where required."]
      },
      {
        id: "service-providers",
        titleKm: "៦. អ្នកផ្ដល់សេវាបច្ចេកវិទ្យា និងការផ្ទេរទិន្នន័យ",
        titleEn: "6. Service Providers & International Processing",
        paragraphsKm: ["ដើម្បីដំណើរការវេទិកា យើងអាចពឹងផ្អែកលើអ្នកផ្ដល់សេវាភាគីទីបី ដូចជា Hosting, Database, Cloud Storage, Email, Security និង AI Processing។ ព័ត៌មានចាំបាច់អាចត្រូវបានដំណើរការដោយអ្នកផ្ដល់សេវាទាំងនោះតាមតម្រូវការនៃមុខងារ។ អ្នកផ្ដល់សេវាខ្លះអាចស្ថិតនៅក្រៅប្រទេសកម្ពុជា ដូច្នេះទិន្នន័យអាចត្រូវបានផ្ទេរ ឬដំណើរការនៅប្រទេសផ្សេង។"],
        paragraphsEn: ["We may rely on third-party providers for hosting, databases, cloud storage, email, security, and AI processing. Relevant information may be processed by those providers as needed to operate requested features. Some providers may operate outside Cambodia, so information may be transferred to or processed in other countries."]
      },
      {
        id: "disclosure",
        titleKm: "៧. ការចែករំលែក និងការបង្ហាញព័ត៌មាន",
        titleEn: "7. When Information May Be Disclosed",
        paragraphsKm: ["យើងមិនលក់ព័ត៌មានផ្ទាល់ខ្លួនរបស់អ្នកទេ។ យើងអាចបង្ហាញព័ត៌មានត្រឹមកម្រិតចាំបាច់ទៅកាន់អ្នកផ្ដល់សេវាដែលជួយដំណើរការវេទិកា ដើម្បីការពារសិទ្ធិ និងសុវត្ថិភាព ឆ្លើយតបនឹងសំណើស្របច្បាប់ ឬស៊ើបអង្កេតការបំពានលក្ខខណ្ឌ។"],
        paragraphsEn: ["We do not sell your personal information. We may disclose limited information to providers that help operate the platform, to protect rights and safety, to respond to lawful requests, or to investigate violations of our terms."]
      },
      {
        id: "security-limits",
        titleKm: "៨. ការការពារទិន្នន័យ និងដែនកំណត់",
        titleEn: "8. Data Security & Its Limits",
        paragraphsKm: ["យើងអនុវត្តវិធានការបច្ចេកទេស និងរដ្ឋបាលសមស្រប ដើម្បីកាត់បន្ថយហានិភ័យនៃការចូលប្រើដោយគ្មានការអនុញ្ញាត ការបាត់បង់ ឬការបង្ហាញព័ត៌មាន។ ទោះជាយ៉ាងណា គ្មានប្រព័ន្ធបញ្ជូន ឬរក្សាទុកទិន្នន័យណាមួយអាចធានាសុវត្ថិភាព ១០០% បានទេ។ សូមប្រើពាក្យសម្ងាត់រឹងមាំ និងកុំចែករំលែកព័ត៌មានចូលគណនី។"],
        paragraphsEn: ["We apply appropriate technical and organizational measures to reduce the risk of unauthorized access, loss, or disclosure. However, no method of transmission or storage is completely secure. Use a strong password and do not share your account credentials."]
      },
      {
        id: "your-rights",
        titleKm: "៩. សិទ្ធិ និងការស្នើសុំរបស់អ្នក",
        titleEn: "9. Your Privacy Requests",
        paragraphsKm: ["អាស្រ័យលើច្បាប់ដែលអនុវត្ត អ្នកអាចស្នើសុំចូលមើល កែតម្រូវ ឬលុបព័ត៌មានផ្ទាល់ខ្លួន និងសួរអំពីរបៀបដំណើរការទិន្នន័យ។ យើងអាចត្រូវការផ្ទៀងផ្ទាត់អត្តសញ្ញាណមុនអនុវត្តសំណើ។ សូមផ្ញើសំណើទៅ support@rithratana.com។ កំណត់ត្រាខ្លះអាចត្រូវរក្សាទុកសម្រាប់កាតព្វកិច្ចច្បាប់ សុវត្ថិភាព ឬការដោះស្រាយវិវាទ។"],
        paragraphsEn: ["Subject to applicable law, you may request access to, correction of, or deletion of personal information and ask how it is processed. We may verify your identity before acting. Send requests to support@rithratana.com. Limited records may be retained where required for legal obligations, security, or dispute resolution."]
      },
      {
        id: "children-policy",
        titleKm: "១០. កុមារ និងអ្នកប្រើប្រាស់វ័យក្មេង",
        titleEn: "10. Children & Younger Users",
        paragraphsKm: ["សេវាកម្មនេះមិនត្រូវបានរៀបចំឡើងសម្រាប់កុមារដែលមិនទាន់មានអាយុគ្រប់តាមច្បាប់ដែលអនុវត្តឡើយ។ ប្រសិនបើអ្នកជាឪពុកម្ដាយ ឬអាណាព្យាបាល ហើយជឿថាកុមារបានផ្ដល់ព័ត៌មានផ្ទាល់ខ្លួនដោយមិនសមស្រប សូមទាក់ទងយើង ដើម្បីឱ្យយើងពិនិត្យ និងចាត់វិធានការសមស្រប។"],
        paragraphsEn: ["The service is not intended for children below the age permitted under applicable law. If you are a parent or guardian and believe a child has provided personal information inappropriately, contact us so we can review and take appropriate action."]
      },
      {
        id: "policy-updates",
        titleKm: "១១. ការកែប្រែគោលការណ៍",
        titleEn: "11. Changes to This Policy",
        paragraphsKm: ["យើងអាចកែប្រែគោលការណ៍នេះនៅពេលសេវាកម្ម ឬច្បាប់មានការផ្លាស់ប្ដូរ។ កំណែថ្មីនឹងត្រូវបានបង្ហោះនៅទំព័រនេះជាមួយកាលបរិច្ឆេទធ្វើបច្ចុប្បន្នភាព។ ប្រសិនបើការកែប្រែមានសារៈសំខាន់ យើងនឹងព្យាយាមជូនដំណឹងតាមមធ្យោបាយសមស្រប។"],
        paragraphsEn: ["We may update this policy when the service or applicable law changes. The revised version will be posted on this page with an updated date. Where changes are material, we will seek to provide notice through an appropriate channel."]
      },
    ],
  },
  terms: {
    slug: "terms",
    icon: Scale,
    badgeKm: "ផ្លូវច្បាប់ · លក្ខខណ្ឌប្រើប្រាស់",
    badgeEn: "Legal · Terms of Service",
    titleKm: "លក្ខខណ្ឌប្រើប្រាស់ (Terms of Service)",
    titleEn: "Terms of Service",
    summaryKm:
      "ច្បាប់ និងលក្ខខណ្ឌនៃការប្រើប្រាស់វេបសាយ MusicKH AI, Studio, ក្រេឌីត និងការទទួលខុសត្រូវរបស់អ្នកប្រើប្រាស់។",
    summaryEn:
      "The terms governing your access to the MusicKH AI public website, Studio workspace, credits, and acceptable use.",
    updatedKm: "ធ្វើបច្ចុប្បន្នភាពចុងក្រោយ៖ ធ្នូ ២០២៦",
    updatedEn: "Last updated: December 2026",
    articles: [
      {
        id: "acceptance",
        titleKm: "១. ការទទួលយកលក្ខខណ្ឌ និងគណនី",
        titleEn: "1. Acceptance & Account Responsibility",
        paragraphsKm: [
          "ដោយការចូលប្រើប្រាស់ MusicKH AI អ្នកយល់ព្រមគោរពតាមលក្ខខណ្ឌទាំងនេះ។ អ្នកទទួលខុសត្រូវក្នុងការរក្សាពាក្យសម្ងាត់ និងសុវត្ថិភាពគណនីរបស់អ្នក។",
        ],
        paragraphsEn: [
          "By accessing MusicKH AI, you agree to these Terms of Service. You are responsible for safeguarding your account credentials and all activity performed under your account.",
        ],
      },
      {
        id: "acceptable-use",
        titleKm: "២. ការប្រើប្រាស់ដែលអនុញ្ញាត និងការហាមឃាត់",
        titleEn: "2. Acceptable Use & Prohibited Conduct",
        paragraphsKm: [
          "MusicKH AI ត្រូវបានបង្កើតឡើងសម្រាប់ការច្នៃប្រឌិតតន្ត្រី និងអូឌីយ៉ូស្របច្បាប់។ សកម្មភាពខាងក្រោមត្រូវបានហាមឃាត់ដាច់ខាត៖",
        ],
        paragraphsEn: [
          "MusicKH AI is built for lawful, ethical music and audio production. The following activities are strictly prohibited:",
        ],
        bulletsKm: [
          "ការក្លូន ឬបម្លែងសំឡេងអ្នកដទៃដោយគ្មានការអនុញ្ញាតជាលាយលក្ខណ៍អក្សរពីម្ចាស់សំឡេង។",
          "ការបង្ហោះមាតិកាបំពានសិទ្ធិអ្នកនិពន្ធ ការបន្លំអត្តសញ្ញាណ ឬមាតិកាខុសច្បាប់។",
          "ការព្យាយាមវាយប្រហារប្រព័ន្ធ បំពាន Rate Limit ឬរំលងការត្រួតពិនិត្យសុវត្ថិភាព។",
        ],
        bulletsEn: [
          "Cloning or converting any individual's voice without verified written authorization.",
          "Uploading infringing copyrighted material, deceptive impersonation, or unlawful content.",
          "Attempting to disrupt infrastructure, bypass rate limits, or circumvent security controls.",
        ],
      },
      {
        id: "credits-refunds",
        titleKm: "៣. ក្រេឌីត និងការបង្វិលក្រេឌីតវិញ",
        titleEn: "3. Credits & Automated Job Refunds",
        paragraphsKm: [
          "ឧបករណ៍ AI មួយចំនួនអាចប្រើក្រេឌីតតាមប្រភេទការងារ។ ប្រសិនបើការងារបរាជ័យដោយបញ្ហាបច្ចេកទេស សូមពិនិត្យប្រវត្តិការងារ និងសមតុល្យក្រេឌីត ឬទាក់ទងជំនួយ ដើម្បីឱ្យក្រុមការងារពិនិត្យ និងកែតម្រូវតាមស្ថានភាពជាក់ស្ដែង។",
        ],
        paragraphsEn: [
          "Certain AI tools may consume credits per job. If a job fails due to a technical issue, review your job history and credit balance or contact support so the issue can be reviewed and any appropriate adjustment can be made.",
        ],
      },
      {
        id: "service-availability",
        titleKm: "៤. ស្ថិរភាពសេវា និងការកែប្រែ",
        titleEn: "4. Service Availability & Updates",
        paragraphsKm: [
          "យើងអាចធ្វើបច្ចុប្បន្នភាពម៉ូដែល AI, ជួសជុលប្រព័ន្ធ ឬបិទ/បើកមុខងារមួយចំនួនជាបណ្តោះអាសន្នដើម្បីរក្សាគុណភាព និងសុវត្ថិភាពសេវាកម្ម។",
        ],
        paragraphsEn: [
          "We may update AI models, perform scheduled maintenance, or temporarily pause specific features to preserve platform quality and security.",
        ],
      },
      {
        id: "eligibility",
        titleKm: "៥. សិទ្ធិប្រើប្រាស់ និងអាយុ",
        titleEn: "5. Eligibility",
        paragraphsKm: ["អ្នកត្រូវមានសមត្ថភាពផ្លូវច្បាប់ក្នុងការទទួលយកលក្ខខណ្ឌទាំងនេះ។ ប្រសិនបើអ្នកប្រើសេវាកម្មក្នុងនាមអង្គភាព ឬក្រុមការងារ អ្នកបញ្ជាក់ថាមានសិទ្ធិអនុញ្ញាតឱ្យអង្គភាពនោះគោរពតាមលក្ខខណ្ឌ។ អ្នកមិនត្រូវប្រើសេវាកម្ម ប្រសិនបើច្បាប់ហាមឃាត់ការប្រើប្រាស់របស់អ្នក។"],
        paragraphsEn: ["You must have the legal capacity to accept these Terms. If you use the service on behalf of an organization or team, you represent that you are authorized to bind that organization. You may not use the service where doing so is prohibited by law."]
      },
      {
        id: "user-content",
        titleKm: "៦. មាតិកា និងឯកសារដែលអ្នកផ្ដល់",
        titleEn: "6. Your Content & Uploads",
        paragraphsKm: ["អ្នកនៅតែរក្សាសិទ្ធិដែលអ្នកមានលើឯកសារ សំឡេង ទំនុកច្រៀង Prompt និងមាតិកាដែលអ្នកបញ្ចូល។ អ្នកផ្ដល់សិទ្ធិមានកំណត់ដល់ MusicKH AI ដើម្បីទទួល រក្សាទុក បញ្ជូន និងដំណើរការមាតិកានោះត្រឹមតែចាំបាច់សម្រាប់ផ្ដល់មុខងារដែលអ្នកស្នើសុំ ការពារសុវត្ថិភាព និងផ្ដល់ជំនួយ។ អ្នកត្រូវមានសិទ្ធិ ឬការអនុញ្ញាតចាំបាច់មុន Upload មាតិកាណាមួយ។"],
        paragraphsEn: ["You retain the rights you hold in the audio, recordings, lyrics, prompts, and other content you submit. You grant MusicKH AI limited permission to receive, store, transmit, and process that content only as reasonably necessary to provide requested features, maintain security, and provide support. You must hold all rights and permissions required before uploading content."]
      },
      {
        id: "ai-outputs",
        titleKm: "៧. លទ្ធផលដែលបង្កើតដោយ AI",
        titleEn: "7. AI-Generated Outputs",
        paragraphsKm: ["លទ្ធផល AI អាចមានភាពមិនត្រឹមត្រូវ ស្រដៀងនឹងស្នាដៃផ្សេង ឬមិនសមស្របតាមការរំពឹងទុក។ លទ្ធផលពី Prompt ដូចគ្នាអាចខុសគ្នា ហើយមិនមានការធានាថាលទ្ធផលមានលក្ខណៈផ្ដាច់មុខ ឬអាចទទួលបានការការពារសិទ្ធិអ្នកនិពន្ធតាមច្បាប់ឡើយ។ អ្នកត្រូវពិនិត្យលទ្ធផល និងទទួលខុសត្រូវចំពោះការប្រើប្រាស់ និងការចែកចាយរបស់ខ្លួន។"],
        paragraphsEn: ["AI outputs may be inaccurate, resemble other works, or fail to meet expectations. Similar prompts may produce similar or different results. We do not guarantee that an output is unique or eligible for copyright protection. You are responsible for reviewing and using outputs lawfully."]
      },
      {
        id: "credits-payments",
        titleKm: "៨. ក្រេឌីត និងការទូទាត់",
        titleEn: "8. Credits & Payments",
        paragraphsKm: ["ក្រេឌីតអាចត្រូវបានប្រើសម្រាប់មុខងារមួយចំនួន ប្រសិនបើមុខងារនោះត្រូវបានបើក និងបង្ហាញក្នុងគណនីអ្នក។ សូមពិនិត្យតម្លៃក្រេឌីតមុនចាប់ផ្ដើម Job និងពិនិត្យប្រវត្តិការងារសម្រាប់ការកែតម្រូវ។ នៅកាលបរិច្ឆេទធ្វើបច្ចុប្បន្នភាពនេះ មុខងារទូទាត់ប្រាក់តាមវេទិកាមិនទាន់ត្រូវបានបើកទេ។ កុំផ្ញើព័ត៌មានកាត ឬព័ត៌មានធនាគារតាមអ៊ីមែល។"],
        paragraphsEn: ["Credits may be used for certain features when enabled and displayed in your account. Review the credit cost before starting a job and check job history for any adjustments. As of this update, platform payment processing is not enabled. Do not send payment-card or banking information by email."]
      },
      {
        id: "third-party-services",
        titleKm: "៩. សេវាកម្មភាគីទីបី",
        titleEn: "9. Third-Party Services",
        paragraphsKm: ["មុខងារមួយចំនួនអាចពឹងផ្អែកលើសេវាកម្ម AI, Hosting, Storage ឬតំណភ្ជាប់ពីភាគីទីបី។ សេវាកម្មទាំងនោះអាចមានលក្ខខណ្ឌ និងគោលការណ៍ឯកជនភាពផ្ទាល់ខ្លួន។ MusicKH AI មិនគ្រប់គ្រងលើសេវាកម្មភាគីទីបីទាំងអស់ទេ។"],
        paragraphsEn: ["Some features may rely on third-party AI, hosting, storage, or linked services. Those services may have their own terms and privacy policies. MusicKH AI does not control every third-party service."]
      },
      {
        id: "suspension",
        titleKm: "១០. ការផ្អាក ឬបញ្ចប់ការចូលប្រើប្រាស់",
        titleEn: "10. Suspension & Termination",
        paragraphsKm: ["យើងអាចកំណត់ កម្រិត ផ្អាក ឬបញ្ចប់ការចូលប្រើប្រាស់ ប្រសិនបើមានការបំពានលក្ខខណ្ឌ ហានិភ័យសុវត្ថិភាព កាតព្វកិច្ចច្បាប់ ឬការប្រើប្រាស់ដែលអាចបង្កគ្រោះថ្នាក់ដល់អ្នកប្រើប្រាស់ និងវេទិកា។ អ្នកអាចស្នើសុំជំនួយតាម support@rithratana.com។"],
        paragraphsEn: ["We may limit, suspend, or terminate access where there is a terms violation, security risk, legal obligation, or use that may harm users or the platform. You may contact support@rithratana.com for assistance."]
      },
      {
        id: "disclaimers-liability",
        titleKm: "១១. ការធានា និងដែនកំណត់ការទទួលខុសត្រូវ",
        titleEn: "11. Disclaimers & Liability",
        paragraphsKm: ["សេវាកម្មត្រូវបានផ្ដល់តាមស្ថានភាពដែលមាន និងអាស្រ័យលើភាពអាចប្រើប្រាស់បាន។ យើងមិនធានាថាសេវាកម្មដំណើរការឥតឈប់ឈរ គ្មានកំហុស ឬបំពេញតម្រូវការគ្រប់ករណីទេ។ តាមកម្រិតដែលច្បាប់អនុញ្ញាត យើងមិនទទួលខុសត្រូវចំពោះការខូចខាតដោយប្រយោល ឬជាផលវិបាកដែលកើតពីការប្រើប្រាស់មិនត្រឹមត្រូវ ឬការមិនអាចប្រើសេវាកម្មបាន។ គ្មានអ្វីក្នុងលក្ខខណ្ឌនេះកាត់បន្ថយសិទ្ធិដែលច្បាប់មិនអនុញ្ញាតឱ្យលះបង់ឡើយ។"],
        paragraphsEn: ["The service is provided as available. We do not warrant uninterrupted, error-free operation or suitability for every purpose. To the extent permitted by law, we are not liable for indirect or consequential loss arising from improper use or inability to use the service. Nothing in these Terms excludes rights or liability that cannot lawfully be excluded."]
      },
      {
        id: "disputes",
        titleKm: "១២. ការដោះស្រាយវិវាទ",
        titleEn: "12. Disputes",
        paragraphsKm: ["ភាគីទាំងពីរគួរព្យាយាមដោះស្រាយបញ្ហាតាមរយៈការទាក់ទង និងការចរចាដោយសុចរិតជាមុន។ ការដោះស្រាយចុងក្រោយត្រូវគោរពតាមច្បាប់ដែលអនុវត្ត និងសិទ្ធិអ្នកប្រើប្រាស់ដែលច្បាប់បង្ខំឱ្យការពារ។"],
        paragraphsEn: ["The parties should first seek to resolve issues through good-faith communication. Any final resolution remains subject to applicable law and mandatory user protections."]
      },
      {
        id: "terms-updates",
        titleKm: "១៣. ការកែប្រែលក្ខខណ្ឌ",
        titleEn: "13. Changes to These Terms",
        paragraphsKm: ["យើងអាចកែប្រែលក្ខខណ្ឌនេះនៅពេលមានការផ្លាស់ប្ដូរមុខងារ សុវត្ថិភាព ឬច្បាប់។ កំណែថ្មីនឹងបង្ហោះនៅទំព័រនេះជាមួយកាលបរិច្ឆេទថ្មី។ ប្រសិនបើការកែប្រែមានផលប៉ះពាល់សំខាន់ យើងនឹងព្យាយាមជូនដំណឹងតាមមធ្យោបាយសមស្រប។"],
        paragraphsEn: ["We may revise these Terms when features, security requirements, or applicable law change. The updated version will be posted here with a new date. Where a change is material, we will seek to provide notice through an appropriate channel."]
      },
    ],
  },
  copyright: {
    slug: "copyright",
    icon: Copyright,
    badgeKm: "ផ្លូវច្បាប់ · សិទ្ធិអ្នកនិពន្ធ និងការយល់ព្រមសំឡេង",
    badgeEn: "Legal · Copyright & Voice Consent",
    titleKm: "គោលការណ៍សិទ្ធិអ្នកនិពន្ធ និងការយល់ព្រមសំឡេង",
    titleEn: "Copyright & Voice Consent Policy",
    summaryKm:
      "ការការពារសិទ្ធិសិល្បករ ការហាមឃាត់ការប្រើសំឡេងដោយគ្មានការអនុញ្ញាត និងនីតិវិធីស្នើដកមាតិកា (Takedown)។",
    summaryEn:
      "How MusicKH AI protects copyright holders, enforces voice-owner consent, and handles takedown notices.",
    updatedKm: "ធ្វើបច្ចុប្បន្នភាពចុងក្រោយ៖ ធ្នូ ២០២៦",
    updatedEn: "Last updated: December 2026",
    articles: [
      {
        id: "voice-consent-rule",
        titleKm: "១. គោលការណ៍ការយល់ព្រមម្ចាស់សំឡេង (Mandatory Consent)",
        titleEn: "1. Mandatory Voice-Owner Consent",
        paragraphsKm: [
          "MusicKH AI តម្រូវឱ្យគ្រប់ម៉ូដែលសំឡេង RVC និងដំណើរការសំឡេងក្លូនទាំងអស់ត្រូវមានការយល់ព្រមច្បាស់លាស់ពីម្ចាស់សំឡេង។ ការប្រើប្រាស់សំឡេងតារាចម្រៀង ឬបុគ្គលសាធារណៈដោយគ្មានសិទ្ធិត្រូវបានហាមឃាត់ដាច់ខាត។",
        ],
        paragraphsEn: [
          "MusicKH AI requires explicit authorization from the voice owner for all RVC voice models and cloning workflows. Unauthorized use of any artist's or public figure's voice is strictly prohibited.",
        ],
      },
      {
        id: "copyright-respect",
        titleKm: "២. ការគោរពកម្មសិទ្ធិបញ្ញា",
        titleEn: "2. Respect for Original Copyright",
        paragraphsKm: [
          "អ្នកប្រើប្រាស់ត្រូវធានាថាឯកសារអូឌីយ៉ូ ទំនុកច្រៀង ឬបទភ្លេងដែល Upload ចូល Studio ជាស្នាដៃផ្ទាល់ខ្លួន ឬមានសិទ្ធិអនុញ្ញាតត្រឹមត្រូវ។",
        ],
        paragraphsEn: [
          "Users must ensure that any audio files, lyrics, or musical recordings uploaded to Studio are either original works or used with proper licensing and rights.",
        ],
      },
      {
        id: "takedown-notice",
        titleKm: "៣. នីតិវិធីរាយការណ៍ការបំពាន (Takedown Notice)",
        titleEn: "3. Copyright & Voice Takedown Procedure",
        paragraphsKm: [
          "ប្រសិនបើអ្នកជាម្ចាស់សិទ្ធិ ឬម្ចាស់សំឡេង ហើយជឿថាមាតិកាណាមួយបំពានសិទ្ធិរបស់អ្នក សូមផ្ញើអ៊ីមែលមក support@rithratana.com ដោយភ្ជាប់ព័ត៌មានខាងក្រោម៖",
        ],
        paragraphsEn: [
          "If you are a rights holder or voice owner and believe content on MusicKH AI infringes your rights, send a notice to support@rithratana.com including:",
        ],
        bulletsKm: [
          "ឈ្មោះពេញ និងព័ត៌មានទំនាក់ទំនងរបស់ម្ចាស់សិទ្ធិ ឬតំណាងស្របច្បាប់។",
          "ការពិពណ៌នាអំពីស្នាដៃ ឬសំឡេងដែលត្រូវបានបំពាន និង URL ឬ Job/Model ID ពាក់ព័ន្ធ។",
          "សេចក្តីបញ្ជាក់ដោយស្មោះត្រង់ថាការប្រើប្រាស់នោះមិនមានការអនុញ្ញាតពីម្ចាស់សិទ្ធិទេ។",
        ],
        bulletsEn: [
          "Full name and contact details of the rights holder or authorized representative.",
          "Identification of the protected work or voice and the specific URL, model name, or ID.",
          "A good-faith statement that the disputed use is not authorized by the rights owner.",
        ],
      },
      {
        id: "enforcement",
        titleKm: "៤. វិធានការអនុវត្ត",
        titleEn: "4. Enforcement & Repeat Infringers",
        paragraphsKm: [
          "យើងនឹងពិនិត្យសំណើដោយផ្អែកលើព័ត៌មាន និងភស្តុតាងដែលបានផ្ដល់ ហើយអាចកំណត់ការចូលប្រើ ដកមាតិកា ឬចាត់វិធានការលើគណនី ប្រសិនបើរកឃើញមូលដ្ឋានសមស្រប។ ពេលវេលាពិនិត្យអាចខុសគ្នាតាមភាពស្មុគស្មាញនៃករណី។",
        ],
        paragraphsEn: [
          "We review notices based on the information and evidence submitted. Where there is a sufficient basis, we may restrict access, remove content, or take action against an account. Review times may vary depending on the complexity of the matter.",
        ],
      },
      {
        id: "notice-requirements",
        titleKm: "៥. ព័ត៌មានដែលត្រូវមានក្នុងសំណើដកមាតិកា",
        titleEn: "5. What a Takedown Notice Should Include",
        paragraphsKm: ["សូមបញ្ជាក់មាតិកាដែលត្រូវបានរាយការណ៍ ទីតាំង ឬ URL របស់វា សិទ្ធិដែលអ្នកអះអាងថាត្រូវបានបំពាន មូលដ្ឋាននៃសិទ្ធិរបស់អ្នក និងព័ត៌មានទំនាក់ទំនងដែលអាចផ្ទៀងផ្ទាត់បាន។ ប្រសិនបើអ្នកជាតំណាង សូមបញ្ជាក់សិទ្ធិតំណាងផងដែរ។"],
        paragraphsEn: ["Identify the reported content and its location or URL, describe the right you believe has been infringed, explain the basis of your ownership or authority, and provide verifiable contact details. Representatives should explain their authority to act."]
      },
      {
        id: "review-process",
        titleKm: "៦. ការពិនិត្យ និងវិធានការបណ្ដោះអាសន្ន",
        titleEn: "6. Review & Interim Measures",
        paragraphsKm: ["យើងអាចស្នើសុំព័ត៌មានបន្ថែម ឬកំណត់ការចូលប្រើមាតិកាជាបណ្ដោះអាសន្ន ខណៈពេលកំពុងពិនិត្យ។ ការដកចេញ ឬស្ដារមាតិកាឡើងវិញអាស្រ័យលើភស្តុតាង បរិបទ និងច្បាប់ដែលអនុវត្ត។ ការដាក់សំណើមិនមានន័យថាមាតិកាត្រូវបានរកឃើញថាបំពានរួចហើយទេ។"],
        paragraphsEn: ["We may request additional information or temporarily restrict access while reviewing a report. Removal or restoration decisions depend on evidence, context, and applicable law. Submitting a notice does not itself establish infringement."]
      },
      {
        id: "false-notices",
        titleKm: "៧. សំណើមិនពិត និងការប្រើប្រាស់ខុសគោលបំណង",
        titleEn: "7. Misuse of the Reporting Process",
        paragraphsKm: ["អ្នកដាក់សំណើត្រូវផ្ដល់ព័ត៌មានដោយស្មោះត្រង់ និងជឿជាក់ថាព័ត៌មានមានភាពត្រឹមត្រូវ។ ការចោទប្រកាន់មិនពិតដោយចេតនា ឬការប្រើនីតិវិធីដើម្បីរំខានអ្នកដទៃ អាចនាំឱ្យមានការកំណត់សិទ្ធិប្រើប្រាស់ និងវិធានការតាមច្បាប់។"],
        paragraphsEn: ["Reporters must act in good faith and provide information they believe to be accurate. Deliberately false claims or abuse of the process may result in access restrictions and other measures permitted by law."]
      },
      {
        id: "voice-model-rules",
        titleKm: "៨. ការគ្រប់គ្រងគំរូសំឡេង",
        titleEn: "8. Voice Model Controls",
        paragraphsKm: ["អ្នកប្រើប្រាស់មិនត្រូវបង្កើត Upload ចែករំលែក ឬប្រើគំរូសំឡេងដែលធ្វើឱ្យមនុស្សផ្សេងយល់ច្រឡំអំពីអត្តសញ្ញាណ ឬការយល់ព្រមរបស់ម្ចាស់សំឡេងឡើយ។ យើងអាចស្នើឯកសារបញ្ជាក់ការអនុញ្ញាត និងអាចដក ឬបិទគំរូដែលមានហានិភ័យ ឬត្រូវបានរាយការណ៍ដោយមានមូលដ្ឋានសមស្រប។"],
        paragraphsEn: ["Users must not create, upload, share, or use voice models in a way that misleads others about a person's identity or consent. We may request evidence of authorization and may restrict or remove models presenting a credible risk or supported rights concern."]
      },
    ],
  },
};

const LEGAL_TABS: Array<{ slug: LegalDocSlug; km: string; en: string }> = [
  { slug: "privacy", km: "គោលការណ៍ឯកជនភាព", en: "Privacy Policy" },
  { slug: "terms", km: "លក្ខខណ្ឌប្រើប្រាស់", en: "Terms of Service" },
  { slug: "copyright", km: "សិទ្ធិអ្នកនិពន្ធ & សំឡេង", en: "Copyright & Voice Consent" },
];

export function LegalPageView({ slug }: { slug: LegalDocSlug }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const doc = LEGAL_DOCS[slug];
  const Icon = doc.icon;

  return (
    <PublicPageShell>
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-8 sm:pt-10 sm:pb-12 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Icon className="h-3.5 w-3.5 text-[#EC168C]" />
            <span>{isKm ? doc.badgeKm : doc.badgeEn}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm ? doc.titleKm : doc.titleEn}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm ? doc.summaryKm : doc.summaryEn}
          </p>

          <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Calendar className="h-3.5 w-3.5" />
            <span>{isKm ? doc.updatedKm : doc.updatedEn}</span>
          </div>

          {/* 3-Tab Switcher Across Legal Pages */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {LEGAL_TABS.map((tab) => {
              const active = tab.slug === slug;
              return (
                <Link
                  key={tab.slug}
                  href={`/${tab.slug}`}
                  className={`inline-flex h-9 items-center rounded-lg px-3.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#EC168C] text-white shadow-xs"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {isKm ? tab.km : tab.en}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Two-Column Legal Reading Layout */}
      <section className="grid gap-8 lg:grid-cols-12 items-start">
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4">
          <div className="studio-panel rounded-xl p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isKm ? "មាតិកា" : "Sections"}
            </div>
            <nav className="space-y-1">
              {doc.articles.map((art) => (
                <a
                  key={art.id}
                  href={`#${art.id}`}
                  className="block rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[#EC168C] transition"
                >
                  {isKm ? art.titleKm : art.titleEn}
                </a>
              ))}
            </nav>
          </div>

          <div className="studio-panel rounded-xl p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
              <FileCheck2 className="h-3.5 w-3.5 text-[#EC168C]" />
              <span>{isKm ? "ទំនាក់ទំនងផ្លូវច្បាប់" : "Legal Contact"}</span>
            </div>
            <p className="text-[11px] leading-5 text-[var(--text-secondary)]">
              {isKm
                ? "សម្រាប់សំណួរអំពីឯកជនភាព ឬសិទ្ធិអ្នកនិពន្ធ សូមទាក់ទងមក៖"
                : "For privacy, terms, or copyright inquiries, contact:"}
            </p>
            <a
              href="mailto:support@rithratana.com"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EC168C] hover:underline"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>support@rithratana.com</span>
            </a>
          </div>
        </aside>

        <div className="lg:col-span-9 space-y-5">
          {doc.articles.map((art) => {
            const paragraphs = isKm ? art.paragraphsKm : art.paragraphsEn;
            const bullets = isKm ? art.bulletsKm : art.bulletsEn;
            return (
              <article
                key={art.id}
                id={art.id}
                className="scroll-mt-28 studio-panel rounded-xl p-6 sm:p-8 space-y-4"
              >
                <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
                  {isKm ? art.titleKm : art.titleEn}
                </h2>
                <div className="space-y-3 text-sm leading-7 text-[var(--text-secondary)]">
                  {paragraphs.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
                {bullets && bullets.length > 0 && (
                  <ul className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4 text-sm leading-6 text-[var(--text-secondary)]">
                    {bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2.5">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#EC168C]" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}

          {/* Bottom Legal Contact Card */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {isKm ? "មានសំណួរ ឬសំណើផ្នែកផ្លូវច្បាប់?" : "Questions or Legal Requests?"}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {isKm
                  ? "ផ្ញើសារមកកាន់ក្រុមការងារ MusicKH AI តាមអ៊ីមែល ឬទំព័រទាក់ទងជំនួយ។"
                  : "Reach our compliance and support team via email or the contact form."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href="mailto:support@rithratana.com"
                className="btn-secondary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
              >
                <Mail className="h-3.5 w-3.5 text-[#EC168C]" />
                <span>support@rithratana.com</span>
              </a>
              <Link
                href="/help/contact"
                className="btn-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
              >
                <span>{isKm ? "ទាក់ទងជំនួយ" : "Contact Form"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicPageShell>
  );
}
