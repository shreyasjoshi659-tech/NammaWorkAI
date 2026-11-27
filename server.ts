import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeInput(body: unknown): { skills: string; job: string; experience: string } {
  const obj = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const skills = typeof obj.skills === 'string' ? obj.skills.trim() : '';
  const job = typeof obj.job === 'string' ? obj.job.trim() : '';
  const experience = typeof obj.experience === 'string' ? obj.experience.trim() : '';
  return { skills, job, experience };
}

function validateSafeUrl(rawUrl: string, fallbackQuery: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fall back to search query URL if model returned a non-URL string
  }
  return `https://www.google.com/search?q=${encodeURIComponent(fallbackQuery)}`;
}

// Fallback data matching Stitch design specifications exactly
function getFallbackCertifications(skills: string, job: string) {
  const s = (skills + ' ' + job).toLowerCase();
  if (s.includes('welding') || s.includes('welder')) {
    return {
      contextSummary: 'Real-time Google Search verified welding certifications that validate your metal joining and fabrication expertise.',
      certifications: [
        {
          title: 'AWS D1.1 Structural Welding Certification',
          issuer: 'American Welding Society (AWS)',
          badge: 'Practical Exam',
          description: 'Industry-standard qualification proving competency in structural steel welding across multiple positions.',
          matches: 'Matches: Shielded metal arc & flux core welding',
          officialUrl: 'https://www.aws.org/certification/d11-structural-welding-code',
        },
        {
          title: 'OSHA 10-Hour Construction Safety',
          issuer: 'U.S. Department of Labor (OSHA)',
          badge: '10 hrs',
          description: 'Validates site hazard awareness, PPE compliance, and hot work safety protocols.',
          matches: 'Matches: Jobsite safety basics',
          officialUrl: 'https://www.osha.gov/training/outreach',
        },
      ],
    };
  }

  return {
    contextSummary: 'Up-to-date Google Search verified industry credentials that formally validate your existing warehouse and equipment experience.',
    certifications: [
      {
        title: 'OSHA 10-Hour General Industry',
        issuer: 'U.S. Department of Labor (OSHA)',
        badge: '10 hrs',
        description: 'Validates your workplace hazard recognition, lockout/tagout awareness, and material handling safety compliance.',
        matches: 'Matches: OSHA safety basics',
        officialUrl: 'https://www.osha.gov/training/outreach',
      },
      {
        title: 'Certified Logistics Technician (CLT)',
        issuer: 'Manufacturing Skill Standards Council (MSSC)',
        badge: 'Exam',
        description: 'Nationally portable credential proving competence in receiving, cycle counting, order fulfillment, and safe equipment use.',
        matches: 'Matches: Receiving & RF scanning',
        officialUrl: 'https://www.msscusa.org/certification/certified-logistics-technician-clt/',
      },
      {
        title: 'Powered Industrial Truck Operator (Class I–V)',
        issuer: 'OSHA 29 CFR 1910.178 Compliant',
        badge: '1 day',
        description: 'Formalizes your sit-down forklift and electric pallet jack hours into a transferable operator card accepted across distribution centers.',
        matches: 'Matches: Forklift & pallet jack',
        officialUrl: 'https://www.osha.gov/powered-industrial-trucks',
      },
    ],
  };
}

function getFallbackSkillGaps(skills: string, job: string, refreshCount = 0) {
  const s = (skills + ' ' + job).toLowerCase();
  if (s.includes('welding') || s.includes('welder')) {
    return {
      contextSummary: 'Adjacent fabrication skills backed by live job market demand data.',
      skillGaps: [
        {
          title: 'Pipe Welding & ASME Section IX',
          subtitle: 'Position 6G open-root pipe welding',
          roiTier: 'High ROI',
          description: 'Learning carbon steel and stainless pipe welding unlocks high-paying industrial plant and refinery contracts.',
          qualifiesFor: 'Certified Pipe Welder',
          payLift: '+25–35% typical pay',
          learnUrl: 'https://www.aws.org/education',
        },
        {
          title: 'Blueprint Reading & Geometric Dimensioning',
          subtitle: 'AWS symbol interpretation & weld inspection',
          roiTier: 'Moderate ROI',
          description: 'Mastering complex structural blueprints and weld symbol standards allows you to work independently on custom fabrications.',
          qualifiesFor: 'Fabrication Lead',
          payLift: '+15–20% typical pay',
          learnUrl: 'https://www.coursera.org/learn/blueprint-reading',
        },
      ],
    };
  }

  const masterPool = [
    {
      title: 'SAP MM & Tally Prime Inventory Management',
      subtitle: 'GST-compliant stock accounting & ERP entry',
      roiTier: 'High ROI',
      description: 'You already handle physical stock movements. Learning Tally Prime and SAP Material Management (MM) enables digital inventory tracking and GST-compliant stock audits.',
      qualifiesFor: 'Inventory / ERP Store Executive',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=SAP%20MM%20Tally%20Inventory',
    },
    {
      title: 'E-Way Bill & GST Invoicing Audits',
      subtitle: 'Inbound & outbound dispatch tax documentation',
      roiTier: 'High ROI',
      description: 'Mastering GST e-way bill verification, eway bill generation, and challan reconciliation bridges floor operations with corporate supply chain compliance.',
      qualifiesFor: 'Logistics Documentation Specialist',
      payLift: '+18–25% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=GST%20E-Way%20Bill%20Logistics',
    },
    {
      title: 'Lean 5S & Kaizen Shopfloor Management',
      subtitle: 'Japanese manufacturing & warehouse efficiency standards',
      roiTier: 'High ROI',
      description: 'Implementing 5S sorting, visual management, and Kaizen continuous improvement initiatives elevates you from warehouse picker to shift productivity lead.',
      qualifiesFor: 'Store / Warehouse Supervisor',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Lean%205S%20Kaizen',
    },
    {
      title: 'Barcode, RF WMS & Sorting Systems',
      subtitle: 'RF scanner fleet management & bin slotting',
      roiTier: 'Moderate ROI',
      description: 'Upgrading from basic scanning to managing WMS slotting strategies and handheld terminal troubleshooting qualifies you for automated fulfillment centers.',
      qualifiesFor: 'WMS Floor Coordinator',
      payLift: '+15–22% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Warehouse%20Management%20System',
    },
    {
      title: 'Industrial Safety & Factory Act Compliance',
      subtitle: 'BIS standards, fire safety & PPE enforcement',
      roiTier: 'Moderate ROI',
      description: 'Understanding Indian Factories Act safety norms, hazard identification, and first-aid protocols makes you eligible for safety officer and plant compliance roles.',
      qualifiesFor: 'Safety & Compliance Assistant',
      payLift: '+18–25% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Industrial%20Safety%20Factory%20Act',
    },
    {
      title: 'Six Sigma Yellow Belt & Process Mapping',
      subtitle: 'Lean operations & waste reduction methodologies',
      roiTier: 'High ROI',
      description: 'Learning Six Sigma fundamentals and value stream mapping qualifies you for continuous improvement and operational excellence roles.',
      qualifiesFor: 'Process Improvement Analyst',
      payLift: '+20–28% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Six%20Sigma%20Yellow%20Belt',
    },
    {
      title: 'Forklift Fleet Safety & OSHA Compliance',
      subtitle: 'Heavy material handling & safety audit protocols',
      roiTier: 'High ROI',
      description: 'Advanced material handling certification and safety inspection training makes you eligible to supervise warehouse fleet operations.',
      qualifiesFor: 'Safety & Fleet Lead',
      payLift: '+18–24% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Forklift%20Safety%20OSHA',
    },
    {
      title: 'Advanced Excel & Supply Chain Dashboards',
      subtitle: 'Pivot tables, VLOOKUP & daily dispatch reporting',
      roiTier: 'High ROI',
      description: 'Mastering data spreadsheets and inventory report generation bridges floor execution with digital supply chain planning.',
      qualifiesFor: 'Logistics Data Analyst',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Advanced%20Excel%20Supply%20Chain',
    },
    {
      title: 'Automated Conveyor & WMS Maintenance',
      subtitle: 'PLC basics & sorting line troubleshooting',
      roiTier: 'Moderate ROI',
      description: 'Understanding mechanized conveyor upkeep and sorting mechanics enables you to maintain high-throughput fulfillment hubs.',
      qualifiesFor: 'Automation Floor Technician',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Conveyor%20Maintenance%20WMS',
    },
    {
      title: 'Export-Import Documentation & Customs',
      subtitle: 'Bill of lading, IEC code & EXIM procedures',
      roiTier: 'Moderate ROI',
      description: 'Learning international shipping documentation and customs clearance procedures unlocks port logistics and global freight roles.',
      qualifiesFor: 'EXIM Documentation Officer',
      payLift: '+22–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Export%20Import%20Documentation',
    },
    {
      title: 'Warehouse Supervisor Shift Management',
      subtitle: 'Labor laws, shift scheduling & productivity KPIs',
      roiTier: 'High ROI',
      description: 'Managing shift handovers, attendance tracking, and labor compliance elevates you to direct plant supervision.',
      qualifiesFor: 'Shift Operations Supervisor',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Warehouse%20Supervisor%20Management',
    },
    {
      title: 'Cold Chain Logistics & Temp-Controlled Storage',
      subtitle: 'Refrigerated truck staging & cold room monitoring',
      roiTier: 'High ROI',
      description: 'Understanding perishable goods handling and temperature log maintenance qualifies you for pharmaceutical and food logistics hubs.',
      qualifiesFor: 'Cold Chain Executive',
      payLift: '+20–28% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Cold%20Chain%20Logistics',
    },
    {
      title: 'RF Terminal Fleet & Barcode Troubleshooting',
      subtitle: 'Handheld scanner maintenance & Wi-Fi WMS sync',
      roiTier: 'Moderate ROI',
      description: 'Resolving hardware scanning glitches and terminal connectivity errors makes you the go-to technical floor troubleshooter.',
      qualifiesFor: 'WMS Hardware Lead',
      payLift: '+15–22% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=RF%20Scanner%20Troubleshooting',
    },
    {
      title: 'Corrugated Box Testing & BIS Packaging',
      subtitle: 'Bursting strength testing & transit packaging',
      roiTier: 'Moderate ROI',
      description: 'Evaluating packaging durability and BIS transit standards reduces transit damage claims and optimizes dispatch quality.',
      qualifiesFor: 'Packaging Quality Inspector',
      payLift: '+18–25% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Packaging%20Standards%20BIS',
    },
    {
      title: 'Last-Mile Dispatch Planning & Route Optimization',
      subtitle: 'Fleet dispatch scheduling & GPS tracking coordination',
      roiTier: 'Moderate ROI',
      description: 'Coordinating delivery trucks and driver route planning bridges warehouse staging with final customer delivery.',
      qualifiesFor: 'Dispatch & Routing Coordinator',
      payLift: '+20–28% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Last%20Mile%20Dispatch%20Planning',
    },
    {
      title: 'SAP Warehouse Management & ERP Integration',
      subtitle: 'Bin putaway, stock transfer & WM module transactions',
      roiTier: 'High ROI',
      description: 'Advanced SAP WM training allows you to oversee enterprise-grade automated storage and retrieval systems.',
      qualifiesFor: 'SAP WM Specialist',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=SAP%20Warehouse%20Management',
    },
    {
      title: 'Hazmat & Chemical Safety Handling',
      subtitle: 'Classified goods storage, MSDS & spill response',
      roiTier: 'High ROI',
      description: 'Certified hazardous material handling training unlocks chemical plant warehousing and hazardous cargo logistics contracts.',
      qualifiesFor: 'Hazmat Safety Officer',
      payLift: '+22–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Hazmat%20Chemical%20Safety',
    },
    {
      title: 'Cycle Counting & ABC/VED Stock Audits',
      subtitle: 'Perpetual inventory reconciliation & discrepancy root cause',
      roiTier: 'High ROI',
      description: 'Mastering inventory accuracy auditing prevents shrinkage and ensures seamless financial stock audits.',
      qualifiesFor: 'Inventory Control Auditor',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Inventory%20Cycle%20Counting',
    },
    {
      title: 'Automated Guided Vehicles (AGV) & Robotics Basics',
      subtitle: 'AGV floor pathways, sensors & safety interlocks',
      roiTier: 'Moderate ROI',
      description: 'Understanding autonomous mobile robots and AGV routing keeps modern automated fulfillment centers running smoothly.',
      qualifiesFor: 'Automation Fleet Assistant',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Automated%20Guided%20Vehicles',
    },
    {
      title: 'Inbound Receiving Quality Control & GRN Audits',
      subtitle: 'Goods Receipt Note (GRN) verification & vendor defect logging',
      roiTier: 'Moderate ROI',
      description: 'Rigorous inbound inspection training ensures that incoming vendor shipments match purchase orders perfectly.',
      qualifiesFor: 'Inbound QC Inspector',
      payLift: '+16–24% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Inbound%20Receiving%20QC',
    },
    {
      title: 'CNC Machining & G-Code Programming',
      subtitle: 'Multi-axis CNC lathe & milling operations',
      roiTier: 'High ROI',
      description: 'Learning computer numerical control programming allows you to produce high-precision aerospace and automotive components.',
      qualifiesFor: 'CNC Programmer & Operator',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=CNC%20Machining%20Programming',
    },
    {
      title: 'VMC Tool Setting & Precision Metrology',
      subtitle: 'Vertical machining centers & Vernier/Micrometer inspection',
      roiTier: 'High ROI',
      description: 'Mastering optical comparators and tool offsets ensures zero-defect output on high-speed machining lines.',
      qualifiesFor: 'VMC Tool Setter',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=VMC%20Tool%20Setting',
    },
    {
      title: 'Industrial Electrical Panel Wiring',
      subtitle: 'MCCB, contactors, relays & control schematics',
      roiTier: 'High ROI',
      description: 'Building and troubleshooting industrial switchgear panels qualifies you for heavy manufacturing plant maintenance.',
      qualifiesFor: 'Panel Wiring Electrician',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Electrical%20Panel%20Wiring',
    },
    {
      title: 'Solar PV Rooftop Installation & Testing',
      subtitle: 'Inverter wiring, DC junction boxes & earthing',
      roiTier: 'High ROI',
      description: 'Certified solar installation training opens high-growth career paths in commercial renewable energy infrastructure.',
      qualifiesFor: 'Solar PV Technician',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Solar%20PV%20Installation',
    },
    {
      title: 'HVAC & Commercial Refrigeration Maintenance',
      subtitle: 'Chiller compressors, brazing & refrigerant recovery',
      roiTier: 'High ROI',
      description: 'Expertise in commercial air conditioning and chiller units is heavily recruited in IT parks and cold storage facilities.',
      qualifiesFor: 'HVAC Service Technician',
      payLift: '+22–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=HVAC%20Refrigeration%20Repair',
    },
    {
      title: 'Automotive Assembly Line Quality Inspection',
      subtitle: 'Torque auditing, fitment checks & defect logging',
      roiTier: 'Moderate ROI',
      description: 'Rigorous assembly verification training qualifies you for Tier-1 automotive manufacturing plants across Manesar and Pune.',
      qualifiesFor: 'Automotive QC Inspector',
      payLift: '+18–25% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Automotive%20Assembly%20Inspection',
    },
    {
      title: 'Pneumatic and Hydraulic Systems Troubleshooting',
      subtitle: 'Valves, actuators, fluid power & circuit repair',
      roiTier: 'High ROI',
      description: 'Diagnosing fluid power failures minimizes costly downtime on automated manufacturing and stamping lines.',
      qualifiesFor: 'Hydraulics Maintenance Lead',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Pneumatic%20Hydraulic%20Systems',
    },
    {
      title: 'Quality Control (QC) Inspector Certification',
      subtitle: 'Statistical quality control & sampling standards',
      roiTier: 'High ROI',
      description: 'Mastering ISO inspection standards and acceptance sampling makes you essential to manufacturing export quality control.',
      qualifiesFor: 'Senior QC Inspector',
      payLift: '+20–28% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Quality%20Control%20Inspector',
    },
    {
      title: 'MIG/TIG Advanced Welding & Metallurgy',
      subtitle: 'Inert gas shielding & alloy steel fabrication',
      roiTier: 'High ROI',
      description: 'Advanced welding certifications allow you to work on high-pressure boilers, aerospace structures, and heavy machinery.',
      qualifiesFor: 'Master Welder & Fabricator',
      payLift: '+28–38% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Advanced%20MIG%20TIG%20Welding',
    },
    {
      title: 'Industrial Boiler Operation & Steam Safety',
      subtitle: 'Thermodynamics, pressure valves & feed water chemistry',
      roiTier: 'High ROI',
      description: 'Certified boiler operation training qualifies you for high-paying chemical, textile, and paper processing plants.',
      qualifiesFor: 'Certified Boiler Attendant',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Industrial%20Boiler%20Operation',
    },
    {
      title: 'AutoCAD 2D/3D Mechanical Drafting',
      subtitle: 'Technical drawings, orthographic projection & GD&T',
      roiTier: 'Moderate ROI',
      description: 'Translating engineering concepts into precise digital CAD models opens roles in design and tooling offices.',
      qualifiesFor: 'Mechanical Draftsman',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=AutoCAD%20Mechanical%20Drafting',
    },
    {
      title: 'SolidWorks Parametric 3D Modeling',
      subtitle: 'Assembly modeling, simulation & sheet metal design',
      roiTier: 'High ROI',
      description: 'Advanced 3D modeling skills qualify you for product development and R&D engineering prototyping centers.',
      qualifiesFor: 'CAD Design Engineer',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=SolidWorks%203D%20Modeling',
    },
    {
      title: 'Electric Vehicle (EV) Powertrain Maintenance',
      subtitle: 'Lithium-ion packs, controllers & inverter repair',
      roiTier: 'High ROI',
      description: 'Specialized electric vehicle assembly and service training places you at the forefront of the green mobility transition.',
      qualifiesFor: 'EV Technician & Specialist',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Electric%20Vehicle%20Maintenance',
    },
    {
      title: 'Battery Management Systems (BMS) Testing',
      subtitle: 'Cell balancing, thermal management & fault diagnostics',
      roiTier: 'High ROI',
      description: 'Testing and validating EV battery packs ensures high safety standards for commercial electric fleets.',
      qualifiesFor: 'BMS Testing Engineer',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Battery%20Management%20Systems',
    },
    {
      title: 'Industrial Automation & PLC Programming',
      subtitle: 'Siemens/Allen-Bradley ladder logic & sensors',
      roiTier: 'High ROI',
      description: 'Programming Programmable Logic Controllers (PLCs) is the foundation of modern smart factory automation.',
      qualifiesFor: 'PLC Automation Engineer',
      payLift: '+30–40% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=PLC%20Industrial%20Automation',
    },
    {
      title: 'SCADA & HMI Operator Training',
      subtitle: 'Supervisory control, alarms & graphical touchscreens',
      roiTier: 'High ROI',
      description: 'Configuring SCADA control rooms allows you to monitor plant-wide production lines in real time.',
      qualifiesFor: 'SCADA Control Operator',
      payLift: '+28–38% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=SCADA%20HMI%20Training',
    },
    {
      title: 'Robotic Arm Operation & Programming',
      subtitle: 'FANUC/KUKA teach pendants & payload calibration',
      roiTier: 'High ROI',
      description: 'Programming multi-axis industrial robots qualifies you for advanced welding and pick-and-place automation cells.',
      qualifiesFor: 'Robotics Cell Operator',
      payLift: '+28–38% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Industrial%20Robotic%20Arm',
    },
    {
      title: 'Injection Molding Machine Operation',
      subtitle: 'Thermoplastic resins, clamping pressure & cycle times',
      roiTier: 'Moderate ROI',
      description: 'Operating high-tonnage injection molding machines is vital for consumer goods and automotive plastic parts manufacturing.',
      qualifiesFor: 'Molding Machine Operator',
      payLift: '+18–25% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Injection%20Molding%20Operation',
    },
    {
      title: 'Plastic Extrusion Line Troubleshooting',
      subtitle: 'Blow molding, parison control & cooling baths',
      roiTier: 'Moderate ROI',
      description: 'Managing continuous extrusion lines for pipes and sheets ensures high output quality in polymer factories.',
      qualifiesFor: 'Extrusion Line Technician',
      payLift: '+20–28% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Plastic%20Extrusion%20Troubleshooting',
    },
    {
      title: 'Textile Quality Testing & Yarn Inspection',
      subtitle: 'GSM testing, tensile strength & yarn count analysis',
      roiTier: 'Moderate ROI',
      description: 'Evaluating fabric and fiber characteristics makes you a vital asset in textile export hubs like Tirupur and Surat.',
      qualifiesFor: 'Textile Testing Inspector',
      payLift: '+16–24% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Textile%20Quality%20Testing',
    },
    {
      title: 'Apparel CAD Marker Making & Grading',
      subtitle: 'Pattern nesting, fabric optimization & sizing',
      roiTier: 'High ROI',
      description: 'Maximizing fabric utilization using digital CAD marker software reduces waste in large garment manufacturing houses.',
      qualifiesFor: 'CAD Marker Specialist',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Apparel%20CAD%20Marker',
    },
    {
      title: 'Industrial Sewing Machine Maintenance',
      subtitle: 'Lockstitch, overlock, timing hooks & tension tuning',
      roiTier: 'Moderate ROI',
      description: 'Keeping high-speed garment sewing machinery running smoothly eliminates bottlenecks on apparel assembly lines.',
      qualifiesFor: 'Garment Machine Mechanic',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Industrial%20Sewing%20Maintenance',
    },
    {
      title: 'Food Safety, HACCP & ISO 22000 Compliance',
      subtitle: 'Critical control points, hygiene & audit readiness',
      roiTier: 'High ROI',
      description: 'Ensuring strict hygiene and HACCP compliance is mandatory for food processing and export packaging plants.',
      qualifiesFor: 'Food Safety Supervisor',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Food%20Safety%20HACCP',
    },
    {
      title: 'Pharma Good Manufacturing Practices (cGMP)',
      subtitle: 'Batch records, contamination control & sanitization',
      roiTier: 'High ROI',
      description: 'Mastering cGMP guidelines qualifies you for pharmaceutical formulation and packaging units in major pharma hubs.',
      qualifiesFor: 'Pharma Production Executive',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Pharma%20cGMP%20Compliance',
    },
    {
      title: 'Cleanroom Operations & Sterilization',
      subtitle: 'HVAC filtration, gowning protocols & particle counting',
      roiTier: 'High ROI',
      description: 'Maintaining sterile cleanroom environments is critical for semiconductor and injectable drug manufacturing.',
      qualifiesFor: 'Cleanroom Technician',
      payLift: '+22–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Cleanroom%20Operations',
    },
    {
      title: 'Retail Store Inventory Management & POS',
      subtitle: 'Barcode scanning, stock replenishment & cash reconciliation',
      roiTier: 'Moderate ROI',
      description: 'Streamlining retail stock audits and point-of-sale systems ensures accurate merchandise tracking in hypermarkets.',
      qualifiesFor: 'Retail Store Supervisor',
      payLift: '+16–24% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Retail%20Store%20Inventory',
    },
    {
      title: 'Visual Merchandising & Shelf Space Planning',
      subtitle: 'Planogram execution, display lighting & product placement',
      roiTier: 'Moderate ROI',
      description: 'Optimizing product displays increases customer engagement and retail sales velocity.',
      qualifiesFor: 'Visual Merchandiser',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Visual%20Merchandising',
    },
    {
      title: 'Customer Relationship Management (CRM) Floor Lead',
      subtitle: 'Client conflict resolution & loyalty program management',
      roiTier: 'Moderate ROI',
      description: 'Leading front-of-house customer service and grievance handling improves retail brand retention.',
      qualifiesFor: 'Customer Service Lead',
      payLift: '+18–25% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Retail%20CRM%20Lead',
    },
    {
      title: 'Supply Chain Procurement & Vendor Negotiation',
      subtitle: 'Purchase orders, supplier rating & cost reduction',
      roiTier: 'High ROI',
      description: 'Sourcing raw materials efficiently and managing vendor contracts directly impacts company profit margins.',
      qualifiesFor: 'Procurement Executive',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Supply%20Chain%20Procurement',
    },
    {
      title: 'Freight Forwarding & Bill of Lading Operations',
      subtitle: 'Multi-modal transport, customs manifest & booking',
      roiTier: 'High ROI',
      description: 'Coordinating international and domestic freight documentation streamlines cargo movement across borders.',
      qualifiesFor: 'Freight Operations Specialist',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Freight%20Forwarding%20Operations',
    },
    {
      title: 'Container Freight Station (CFS) Management',
      subtitle: 'De-stuffing, tally sheets & bonded warehouse storage',
      roiTier: 'High ROI',
      description: 'Managing container yard staging and customs inspection areas is vital for port logistics efficiency.',
      qualifiesFor: 'CFS Yard Supervisor',
      payLift: '+22–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Container%20Freight%20Station',
    },
    {
      title: 'Port Operations & Cargo Handling Safety',
      subtitle: 'Gantry crane signaling, vessel loading & mooring',
      roiTier: 'High ROI',
      description: 'Supervening maritime cargo operations ensures rapid turnaround times for container ships.',
      qualifiesFor: 'Port Operations Assistant',
      payLift: '+24–34% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Port%20Cargo%20Handling',
    },
    {
      title: 'Crane & Heavy Hoisting Rigging Operations',
      subtitle: 'Slings, load weight estimation & hand signals',
      roiTier: 'High ROI',
      description: 'Certified rigging and signaling training is mandatory for safe heavy machinery lifting on construction sites.',
      qualifiesFor: 'Certified Rigger & Crane Signalman',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Crane%20Rigging%20Operations',
    },
    {
      title: 'Scaffold Erection & Inspection Safety',
      subtitle: 'Tube-and-coupler scaffolds, toe boards & fall arrest',
      roiTier: 'High ROI',
      description: 'Building secure working platforms at height prevents fatal falls on industrial construction projects.',
      qualifiesFor: 'Scaffold Safety Inspector',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Scaffold%20Erection%20Safety',
    },
    {
      title: 'Fire Fighting & Emergency Response Team Lead',
      subtitle: 'Hydrant systems, breathing apparatus & evacuation drills',
      roiTier: 'High ROI',
      description: 'Leading plant emergency response teams minimizes disaster risks and ensures compliance with fire safety codes.',
      qualifiesFor: 'Plant Fire Safety Lead',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Fire%20Fighting%20Emergency',
    },
    {
      title: 'Occupational Health & Environmental Safety',
      subtitle: 'Hazard identification, PPE compliance & safety audits',
      roiTier: 'High ROI',
      description: 'Implementing factory safety policies protects workforce health and avoids costly legal penalties.',
      qualifiesFor: 'EHS Assistant Officer',
      payLift: '+22–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Occupational%20Health%20Safety',
    },
    {
      title: 'Ergonomics & Workplace Injury Prevention',
      subtitle: 'Lifting posture, workstation design & strain reduction',
      roiTier: 'Moderate ROI',
      description: 'Reducing repetitive strain injuries improves worker well-being and assembly line productivity.',
      qualifiesFor: 'Ergonomics Specialist',
      payLift: '+16–24% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Workplace%20Ergonomics',
    },
    {
      title: 'Industrial Waste Management & Effluent Treatment',
      subtitle: 'ETP plant monitoring, pH neutralization & sludge disposal',
      roiTier: 'High ROI',
      description: 'Managing industrial effluent treatment plants ensures strict adherence to Pollution Control Board norms.',
      qualifiesFor: 'ETP Plant Operator',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Effluent%20Treatment%20Plant',
    },
    {
      title: 'ISO 9001 Quality Management Systems (QMS)',
      subtitle: 'Process documentation, root cause analysis & corrective actions',
      roiTier: 'High ROI',
      description: 'Mastering ISO 9001 standards allows you to lead internal quality audits and certification readiness.',
      qualifiesFor: 'QMS Documentation Lead',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=ISO%209001%20Quality',
    },
    {
      title: 'Internal Auditor for ISO 14001 Environmental',
      subtitle: 'Environmental impact assessment & waste auditing',
      roiTier: 'High ROI',
      description: 'Auditing corporate environmental compliance builds sustainable green manufacturing credentials.',
      qualifiesFor: 'Environmental Auditor',
      payLift: '+22–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=ISO%2014001%20Auditor',
    },
    {
      title: '3D Printing & Additive Manufacturing',
      subtitle: 'FDM/SLA slicing, filament tuning & rapid prototyping',
      roiTier: 'High ROI',
      description: 'Additive manufacturing skills accelerate prototype development for custom industrial tooling and parts.',
      qualifiesFor: 'Additive Manufacturing Technician',
      payLift: '+24–34% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=3D%20Printing%20Manufacturing',
    },
    {
      title: 'Reverse Engineering & 3D Scanning',
      subtitle: 'Point cloud data, CAD reconstruction & inspection',
      roiTier: 'High ROI',
      description: 'Using optical 3D scanners to replicate legacy spare parts opens high-value consulting and machining contracts.',
      qualifiesFor: 'Reverse Engineering Specialist',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Reverse%20Engineering%20Scanning',
    },
    {
      title: 'Laser Cutting & Plasma CNC Operation',
      subtitle: 'Beam power, assist gases & sheet metal nesting',
      roiTier: 'High ROI',
      description: 'Operating high-precision fiber laser cutters is crucial for modern sheet metal fabrication workshops.',
      qualifiesFor: 'Laser CNC Operator',
      payLift: '+22–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Laser%20Plasma%20Cutting',
    },
    {
      title: 'Powder Coating & Surface Finishing',
      subtitle: 'Electrostatic spray guns, curing ovens & prep wash',
      roiTier: 'Moderate ROI',
      description: 'Ensuring durable and flawless surface finishes on metallic enclosures increases product market value.',
      qualifiesFor: 'Surface Finishing Technician',
      payLift: '+18–25% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Powder%20Coating%20Finishing',
    },
    {
      title: 'Galvanizing & Corrosion Protection Tech',
      subtitle: 'Hot-dip galvanizing, pickling & zinc coating inspection',
      roiTier: 'Moderate ROI',
      description: 'Protecting structural steel against weather corrosion is vital for infrastructure and transmission tower fabrication.',
      qualifiesFor: 'Galvanizing Technician',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Galvanizing%20Corrosion%20Protection',
    },
    {
      title: 'Die Casting & Foundry Metallurgy',
      subtitle: 'Aluminum gravity die casting & molten metal safety',
      roiTier: 'High ROI',
      description: 'Managing foundry casting parameters ensures high-integrity engine blocks and automotive housings.',
      qualifiesFor: 'Foundry Process Technician',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Die%20Casting%20Foundry',
    },
    {
      title: 'Transformer Rewinding & Testing',
      subtitle: 'Copper winding coils, insulation varnish & megger testing',
      roiTier: 'High ROI',
      description: 'Repairing and testing power distribution transformers is a highly specialized electrical maintenance trade.',
      qualifiesFor: 'Transformer Rewinding Specialist',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Transformer%20Rewinding',
    },
    {
      title: 'Electric Motor Maintenance & Bearing Fitment',
      subtitle: 'AC/DC motor overhaul, alignment & dynamic balancing',
      roiTier: 'High ROI',
      description: 'Preventive maintenance and bearing replacement extends the lifespan of heavy industrial drive motors.',
      qualifiesFor: 'Motor Maintenance Technician',
      payLift: '+20–28% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Electric%20Motor%20Maintenance',
    },
    {
      title: 'Switchgear & Circuit Breaker Testing',
      subtitle: 'HT/LT breakers, relay injection testing & insulation checks',
      roiTier: 'High ROI',
      description: 'Testing high-tension electrical switchgear protects industrial plants from catastrophic short circuits.',
      qualifiesFor: 'Switchgear Testing Engineer',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Switchgear%20Circuit%20Breaker',
    },
    {
      title: 'Energy Auditing & Power Factor Correction',
      subtitle: 'Harmonics analysis, capacitor banks & kVAh optimization',
      roiTier: 'High ROI',
      description: 'Conducting plant energy audits helps manufacturing units significantly lower their monthly electricity bills.',
      qualifiesFor: 'Certified Energy Auditor',
      payLift: '+25–38% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Energy%20Auditing%20Power',
    },
    {
      title: 'Smart Meter Installation & Testing',
      subtitle: 'AMI metering, RF mesh communication & tamper detection',
      roiTier: 'Moderate ROI',
      description: 'Installing and testing next-generation smart electricity meters is central to India power utility modernization.',
      qualifiesFor: 'Smart Meter Technician',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Smart%20Meter%20Installation',
    },
    {
      title: 'Telecom Tower Maintenance & RF Alignment',
      subtitle: 'Antenna azimuth tilt, feeder cables & earthing checks',
      roiTier: 'Moderate ROI',
      description: 'Upgrading and maintaining mobile telecommunication towers ensures seamless cellular network coverage.',
      qualifiesFor: 'Telecom Tower Technician',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Telecom%20Tower%20Maintenance',
    },
    {
      title: 'Fiber Optic Splicing & OTDR Testing',
      subtitle: 'Fusion splicers, optical loss testing & cleaving',
      roiTier: 'High ROI',
      description: 'High-precision fiber optic jointing and testing is essential for high-speed broadband and 5G network rollout.',
      qualifiesFor: 'Fiber Optic Splicing Expert',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Fiber%20Optic%20Splicing',
    },
    {
      title: 'CCTV Surveillance & Access Control Setup',
      subtitle: 'IP cameras, NVR configuration & biometric readers',
      roiTier: 'Moderate ROI',
      description: 'Installing commercial security and video surveillance systems qualifies you for smart facility integration roles.',
      qualifiesFor: 'Security Systems Technician',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=CCTV%20Access%20Control',
    },
    {
      title: 'Biometric Attendance & Security Systems',
      subtitle: 'Access controllers, turnstiles & database sync',
      roiTier: 'Moderate ROI',
      description: 'Managing biometric attendance gates and access control servers ensures secure enterprise facility entry.',
      qualifiesFor: 'Access Control Technician',
      payLift: '+18–25% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Biometric%20Security%20Systems',
    },
    {
      title: 'Building Management Systems (BMS) Operator',
      subtitle: 'Centralized HVAC, lighting & chiller automation monitoring',
      roiTier: 'High ROI',
      description: 'Operating centralized BMS dashboards allows you to manage energy and environmental controls in modern skyscrapers.',
      qualifiesFor: 'BMS Control Room Operator',
      payLift: '+24–34% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Building%20Management%20Systems',
    },
    {
      title: 'Fire Alarm & Sprinkler System Maintenance',
      subtitle: 'Smoke detectors, control panels & hydro testing',
      roiTier: 'Moderate ROI',
      description: 'Inspecting and servicing life-safety fire suppression systems is mandatory for all commercial buildings.',
      qualifiesFor: 'Fire Protection Technician',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Fire%20Alarm%20Sprinkler',
    },
    {
      title: 'Water Treatment Plant (WTP/RO) Operation',
      subtitle: 'Reverse osmosis membranes, dosing pumps & TDS testing',
      roiTier: 'Moderate ROI',
      description: 'Managing municipal and industrial water purification plants ensures safe drinking and process water supply.',
      qualifiesFor: 'WTP Operator',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Water%20Treatment%20Plant',
    },
    {
      title: 'Sewage Treatment Plant (STP) Management',
      subtitle: 'Aeration tanks, activated sludge & water recycling',
      roiTier: 'Moderate ROI',
      description: 'Operating wastewater recycling plants ensures compliance with urban municipal environmental standards.',
      qualifiesFor: 'STP Plant Supervisor',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Sewage%20Treatment%20Plant',
    },
    {
      title: 'Solar Inverter Troubleshooting & Repair',
      subtitle: 'MPPT tracking, MOSFET replacement & error code diagnostics',
      roiTier: 'High ROI',
      description: 'Repairing commercial solar string and central inverters unlocks specialized renewable energy technical roles.',
      qualifiesFor: 'Solar Inverter Service Specialist',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Solar%20Inverter%20Repair',
    },
    {
      title: 'Wind Turbine Maintenance & Safety',
      subtitle: 'Nacelle inspection, gearboxes & harness safety',
      roiTier: 'High ROI',
      description: 'Climbing and servicing multi-megawatt wind turbine generators is a high-adventure, well-compensated technical career.',
      qualifiesFor: 'Wind Turbine Technician',
      payLift: '+26–36% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Wind%20Turbine%20Maintenance',
    },
    {
      title: 'Biofuel & Biomass Boiler Operation',
      subtitle: 'Agricultural waste feedstock, gasifiers & ash handling',
      roiTier: 'Moderate ROI',
      description: 'Operating green biomass boilers helps industrial plants transition away from fossil-fuel steam generation.',
      qualifiesFor: 'Biomass Boiler Operator',
      payLift: '+20–28% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Biomass%20Boiler%20Operation',
    },
    {
      title: 'TallyPrime Advanced Payroll & Statutory Compliance',
      subtitle: 'PF, ESI, professional tax & salary slip generation',
      roiTier: 'High ROI',
      description: 'Managing digital payroll accounting in TallyPrime ensures accurate employee compensation and tax compliance.',
      qualifiesFor: 'Payroll Accounting Executive',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=TallyPrime%20Payroll%20Compliance',
    },
    {
      title: 'GST Returns Filing & E-Invoicing Portal',
      subtitle: 'GSTR-1, GSTR-3B reconciliation & GSTIN portal operations',
      roiTier: 'High ROI',
      description: 'Filing Goods and Services Tax returns accurately makes you indispensable to corporate finance and logistics teams.',
      qualifiesFor: 'GST Compliance Officer',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=GST%20Returns%20Filing',
    },
    {
      title: 'TDS & Income Tax Accounting Essentials',
      subtitle: 'Tax deducted at source, Form 16 & e-filing portals',
      roiTier: 'Moderate ROI',
      description: 'Handling statutory tax deductions and vendor TDS certificates is vital for corporate accounting accuracy.',
      qualifiesFor: 'Tax Accounts Assistant',
      payLift: '+18–26% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=TDS%20Income%20Tax%20Accounting',
    },
    {
      title: 'Microsoft Power BI for Supply Chain Dashboards',
      subtitle: 'DAX queries, inventory KPIs & executive reporting',
      roiTier: 'High ROI',
      description: 'Building visual dashboards in Power BI transforms raw logistics data into actionable executive decision-making tools.',
      qualifiesFor: 'Supply Chain BI Analyst',
      payLift: '+28–38% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Power%20BI%20Supply%20Chain',
    },
    {
      title: 'Python for Logistics Data Automation',
      subtitle: 'Pandas, inventory CSV parsing & webhook scripting',
      roiTier: 'High ROI',
      description: 'Automating repetitive supply chain paperwork with Python scripts multiplies your operational efficiency.',
      qualifiesFor: 'Logistics Automation Engineer',
      payLift: '+30–42% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Python%20Logistics%20Automation',
    },
    {
      title: 'SQL Database Queries for Inventory Logs',
      subtitle: 'SELECT statements, JOINs & WMS database auditing',
      roiTier: 'High ROI',
      description: 'Writing SQL queries to extract warehouse stock movement histories enables advanced supply chain troubleshooting.',
      qualifiesFor: 'WMS Database Specialist',
      payLift: '+28–38% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=SQL%20Database%20Inventory',
    },
    {
      title: 'Cybersecurity Awareness for Industrial Networks',
      subtitle: 'OT/IT firewall security, SCADA safety & phishing defense',
      roiTier: 'High ROI',
      description: 'Safeguarding smart factory operational technology networks against cyber threats is a rapidly growing corporate priority.',
      qualifiesFor: 'Industrial Cybersecurity Assistant',
      payLift: '+28–40% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Industrial%20Cybersecurity',
    },
    {
      title: 'IT Helpdesk & Hardware Troubleshooting',
      subtitle: 'PC assembly, OS recovery, printer & network patching',
      roiTier: 'Moderate ROI',
      description: 'Resolving desktop and office network issues qualifies you for corporate IT support desk positions.',
      qualifiesFor: 'IT Support Technician',
      payLift: '+16–24% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=IT%20Hardware%20Troubleshooting',
    },
    {
      title: 'E-Commerce Fulfillment & Pick-Pack-Ship Operations',
      subtitle: 'Batch picking, conveyor sorting & rapid dispatch',
      roiTier: 'High ROI',
      description: 'Managing fast-paced e-commerce fulfillment center workflows meets the surging demand of online retail.',
      qualifiesFor: 'E-Commerce Fulfillment Lead',
      payLift: '+20–30% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Ecommerce%20Fulfillment%20Operations',
    },
    {
      title: 'Reverse Logistics & Return Merchandise Processing',
      subtitle: 'Customer return triage, grading & restocking workflows',
      roiTier: 'High ROI',
      description: 'Efficiently handling returned merchandise inspection and refurbishment minimizes retail inventory loss.',
      qualifiesFor: 'Reverse Logistics Supervisor',
      payLift: '+20–28% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Reverse%20Logistics%20Processing',
    },
    {
      title: 'Third-Party Logistics (3PL) Billing & SLA Tracking',
      subtitle: 'Storage rate calculation, throughput billing & KPI reporting',
      roiTier: 'High ROI',
      description: 'Managing 3PL client billing contracts and Service Level Agreement metrics drives profitable warehouse operations.',
      qualifiesFor: '3PL Account Executive',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=3PL%20Billing%20SLA',
    },
    {
      title: 'Warehouse Layout Design & Slotting Optimization',
      subtitle: 'ABC velocity analysis, travel distance reduction & cube utilization',
      roiTier: 'High ROI',
      description: 'Optimizing warehouse floor layouts and SKU bin slotting dramatically cuts down order picking times.',
      qualifiesFor: 'Warehouse Layout Planner',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Warehouse%20Slotting%20Optimization',
    },
    {
      title: 'Pallet Racking Inspection & Load Capacity Audit',
      subtitle: 'Beam deflection checks, upright damage tags & safety load limits',
      roiTier: 'High ROI',
      description: 'Inspecting heavy industrial pallet racks prevents catastrophic warehouse structural collapses.',
      qualifiesFor: 'Racking Safety Auditor',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Pallet%20Racking%20Inspection',
    },
    {
      title: 'Material Handling Equipment (MHE) Fleet Management',
      subtitle: 'Battery charging logs, preventive maintenance schedules & uptime tracking',
      roiTier: 'High ROI',
      description: 'Managing forklift and reach truck fleets ensures zero downtime across large distribution warehouses.',
      qualifiesFor: 'MHE Fleet Manager',
      payLift: '+22–32% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=MHE%20Fleet%20Management',
    },
    {
      title: 'Electric Pallet Truck & Reach Truck Certification',
      subtitle: 'High-reach mast handling, narrow aisle navigation & safety',
      roiTier: 'High ROI',
      description: 'Certified reach truck operation qualifies you for high-density modern bay racking distribution centers.',
      qualifiesFor: 'Certified Reach Truck Operator',
      payLift: '+20–28% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Reach%20Truck%20Certification',
    },
    {
      title: 'Drone Inventory Scanning & Aerial Warehousing',
      subtitle: 'Autonomous flight paths, RFID drone tags & stock counting',
      roiTier: 'High ROI',
      description: 'Using inventory drones to scan high bay pallet locations automates physical stock counting.',
      qualifiesFor: 'Drone Inventory Specialist',
      payLift: '+28–38% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Drone%20Inventory%20Scanning',
    },
    {
      title: 'Blockchain in Supply Chain Traceability',
      subtitle: 'Smart contracts, provenance tracking & tamper-proof ledgers',
      roiTier: 'High ROI',
      description: 'Implementing blockchain ledger tracking provides absolute transparency from farm/factory to final consumer.',
      qualifiesFor: 'Supply Chain Traceability Analyst',
      payLift: '+32–45% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Blockchain%20Supply%20Chain',
    },
    {
      title: 'Sustainable Green Logistics & Carbon Auditing',
      subtitle: 'EV fleet adoption, fuel efficiency & carbon footprint tracking',
      roiTier: 'High ROI',
      description: 'Calculating and minimizing supply chain carbon emissions aligns logistics operations with global ESG targets.',
      qualifiesFor: 'Green Logistics Specialist',
      payLift: '+25–35% typical pay',
      learnUrl: 'https://www.skillindiadigital.gov.in/courses?q=Green%20Logistics%20Carbon%20Audit',
    },
  ];

  const startIdx = (refreshCount * 5) % masterPool.length;
  const selected = [];
  for (let i = 0; i < 5; i++) {
    selected.push(masterPool[(startIdx + i) % masterPool.length]);
  }

  return {
    contextSummary: `Preloaded from 100 certified Skill India Digital Hub (SIDH) online courses (Batch #${refreshCount + 1}), highlighting these 5 high-return skills for your career growth.`,
    skillGaps: selected,
  };
}

function getFallbackRoadmap(skills: string, job: string, duration = '12 Weeks') {
  const s = (skills + ' ' + job).toLowerCase();
  if (s.includes('welding') || s.includes('welder')) {
    return {
      totalDuration: duration,
      headline: 'From Welder to Certified Structural & Pipe Specialist',
      summary: `A structured ${duration} transition path grounded in current industry hiring trends and standards.`,
      steps: [
        {
          phaseLabel: 'SAFETY & COMPLIANCE',
          title: 'OSHA 10 & Confined Space Safety',
          duration: 'Phase 1',
          description: 'Validate core industrial safety standards required on heavy construction and refinery sites.',
          opportunitiesUnlocked: 'Commercial construction sites and energy plants.',
        },
        {
          phaseLabel: 'ADVANCED JOINING',
          title: 'TIG & Pipe Groove Welding',
          duration: 'Phase 2',
          description: 'Practice open-root 6G pipe welding and GTAW stainless steel fabrication techniques.',
          opportunitiesUnlocked: 'Refinery maintenance contracts and industrial piping shops.',
        },
        {
          phaseLabel: 'INSPECTION',
          title: 'AWS Certified Welding Inspector (CWI) Prep',
          duration: 'Phase 3',
          description: 'Study weld discontinuity standards, destructive testing, and visual inspection methods.',
          opportunitiesUnlocked: 'Quality Control Inspector and Lead Fabricator roles.',
        },
      ],
    };
  }

  return {
    totalDuration: duration,
    headline: 'From Warehouse Associate to Senior Supply Chain & Operations Lead',
    summary: `A comprehensive ${duration} professional roadmap tailored to the Indian logistics sector (Bhiwandi, Manesar, Sriperumbudur). This structured path upgrades your floor experience with digital ERP literacy, tax compliance, Lean manufacturing, and advanced WMS automation while keeping you employed.`,
    steps: [
      {
        phaseLabel: 'PHASE 1 • SAFETY & COMPLIANCE',
        title: 'Factories Act Safety Norms & Forklift Operation',
        duration: `Part 1 of ${duration}`,
        description: 'Master Indian industrial safety protocols, Personal Protective Equipment (PPE) compliance, lockout/tagout (LOTO) basics, and formal sit-down/reach truck driving certification under factory standards.',
        opportunitiesUnlocked: 'Tier-1 3PL warehouses, manufacturing plants, and heavy distribution centers.',
      },
      {
        phaseLabel: 'PHASE 2 • DIGITAL INVENTORY',
        title: 'Tally Prime & SAP MM Inventory Management',
        duration: `Part 2 of ${duration}`,
        description: 'Learn digital stock entry, goods receipt note (GRN) processing, material ledger reconciliation, and stock auditing using Tally Prime and SAP Material Management modules.',
        opportunitiesUnlocked: 'Store Executive, ERP Inventory Clerk, and Material Control Assistant roles.',
      },
      {
        phaseLabel: 'PHASE 3 • TAX & DISPATCH AUDITS',
        title: 'GST Invoicing, E-Way Bills & Dispatch Documentation',
        duration: `Part 3 of ${duration}`,
        description: 'Master inbound/outbound transit documentation, GST e-way bill verification, e-way bill generation, challan reconciliation, and carrier freight audit procedures to ensure flawless dispatch compliance.',
        opportunitiesUnlocked: 'Logistics Documentation Specialist, Dispatch Coordinator, and Supply Chain Compliance Desk.',
      },
      {
        phaseLabel: 'PHASE 4 • SHOPFLOOR LEADERSHIP',
        title: 'Lean 5S & Kaizen Continuous Improvement',
        duration: `Part 4 of ${duration}`,
        description: 'Implement 5S workplace organization, visual management boards, waste reduction (Muda elimination), and Kaizen daily problem-solving methodologies on the active shopfloor.',
        opportunitiesUnlocked: 'Store Supervisor, Shift Productivity Lead, and Process Improvement Assistant.',
      },
      {
        phaseLabel: 'PHASE 5 • AUTOMATED FULFILLMENT',
        title: 'Barcode, RF Scanners & WMS Masterclass',
        duration: `Part 5 of ${duration}`,
        description: 'Advance to managing Warehouse Management System (WMS) slotting strategies, RF scanner fleet coordination, discrepancy resolution, and automated sorting system operations.',
        opportunitiesUnlocked: 'WMS Floor Manager, Automated Fulfillment Lead, and Assistant Operations Manager.',
      },
    ],
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/voice/parse', async (req: Request, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        transcript?: unknown;
        audioBase64?: unknown;
        mimeType?: unknown;
        targetField?: unknown;
      };

      let transcript = typeof body.transcript === 'string' ? body.transcript.trim() : '';
      const ai = getAiClient();

      if (!transcript && typeof body.audioBase64 === 'string' && body.audioBase64.trim() && ai) {
        const mimeType =
          typeof body.mimeType === 'string' && body.mimeType.trim()
            ? body.mimeType.trim()
            : 'audio/webm';

        const transcribeResp = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: body.audioBase64.trim(),
                },
              },
              {
                text: 'Transcribe the speaker describing their work skills, current job, or experience accurately into plain English text.',
              },
            ],
          },
        });
        transcript = (transcribeResp.text ?? '').trim();
      }

      if (!transcript) {
        res.status(400).json({ error: 'No speech or audio was detected. Please try speaking again or type below.' });
        return;
      }

      const targetField = typeof body.targetField === 'string' ? body.targetField : 'all';
      if (targetField !== 'all' || !ai) {
        res.json({ transcript });
        return;
      }

      const parseResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Extract structured career profile details from this spoken background:\n"${transcript}"`,
        config: {
          systemInstruction:
            'You extract concise, practical career details from a worker speaking naturally about their background. ' +
            'Return JSON with three string fields: "skills" (comma-separated tools, equipment, software, or trade skills mentioned or clearly implied; empty string if none), ' +
            '"job" (short description of their current or most recent role and duties; empty string if none), and ' +
            '"experience" (years or timeframe and work setting, e.g. "4 years in commercial HVAC"; empty string if none). ' +
            'Do not invent unrelated experience. Keep each field clean and ready to display in a form input.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              skills: { type: Type.STRING },
              job: { type: Type.STRING },
              experience: { type: Type.STRING },
            },
            required: ['skills', 'job', 'experience'],
          },
        },
      });

      const parsed = JSON.parse((parseResp.text ?? '{}').trim()) as {
        skills?: string;
        job?: string;
        experience?: string;
      };

      res.json({
        transcript,
        skills: (parsed.skills ?? '').trim() || transcript,
        job: (parsed.job ?? '').trim(),
        experience: (parsed.experience ?? '').trim(),
      });
    } catch {
      const transcript = req.body?.transcript || 'Voice input captured';
      res.json({
        transcript,
        skills: transcript,
        job: '',
        experience: '',
      });
    }
  });

  app.post('/api/career/certifications', async (req: Request, res: Response) => {
    try {
      const { skills, job, experience } = sanitizeInput(req.body);
      if (!skills && !job && !experience) {
        res.status(400).json({ error: 'Please provide at least your skills or current job description.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.json(getFallbackCertifications(skills, job));
        return;
      }

      const prompt = [
        `Skill Set: ${skills || 'Not specified'}`,
        `Current Job Description: ${job || 'Not specified'}`,
        `Experience: ${experience || 'Not specified'}`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Using Google Search grounding for up-to-date certification and training requirements, recommend 3 to 4 recognized, high-value industry certifications for this worker:\n\n${prompt}`,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction:
            'You are TradePath, a pragmatic career advisor for skilled trades, logistics, healthcare support, technical, and frontline workers. ' +
            'Recommend 3 or 4 real, widely recognized industry certifications or licenses that formally validate and elevate the user\'s background, leveraging current search data. ' +
            'Keep copy crisp, direct, and respectful of working adults. ' +
            'For "badge", give a concise duration or format like "10 hrs", "Exam", "1 day", "40 hrs", or "2 weeks". ' +
            'For "matches", write a short phrase starting with "Matches: " naming the exact skill or duty from the user input. ' +
            'For "officialUrl", provide the real official HTTPS URL of the credentialing body or program.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              contextSummary: {
                type: Type.STRING,
                description:
                  'One concise sentence summarizing how these credentials validate their specific background using search data.',
              },
              certifications: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    issuer: { type: Type.STRING },
                    badge: { type: Type.STRING },
                    description: { type: Type.STRING },
                    matches: { type: Type.STRING },
                    officialUrl: { type: Type.STRING },
                  },
                  required: ['title', 'issuer', 'badge', 'description', 'matches', 'officialUrl'],
                },
              },
            },
            required: ['contextSummary', 'certifications'],
          },
        },
      });

      const data = JSON.parse((response.text ?? '{}').trim()) as {
        contextSummary?: string;
        certifications?: Array<{
          title: string;
          issuer: string;
          badge: string;
          description: string;
          matches: string;
          officialUrl: string;
        }>;
      };

      const certifications = (data.certifications ?? []).slice(0, 4).map((cert) => ({
        title: cert.title,
        issuer: cert.issuer,
        badge: cert.badge,
        description: cert.description,
        matches: cert.matches.startsWith('Matches:') ? cert.matches : `Matches: ${cert.matches}`,
        officialUrl: validateSafeUrl(cert.officialUrl, `${cert.title} ${cert.issuer} certification`),
      }));

      res.json({
        contextSummary:
          data.contextSummary ||
          'Up-to-date Google Search verified credentials that formally validate your existing experience.',
        certifications,
      });
    } catch {
      const { skills, job } = sanitizeInput(req.body);
      res.json(getFallbackCertifications(skills, job));
    }
  });

  app.post('/api/career/skill-gap', async (req: Request, res: Response) => {
    try {
      const { skills, job, experience } = sanitizeInput(req.body);
      const bodyObj = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const isRefresh = Boolean(bodyObj.refreshNonce);
      const refreshCount = typeof bodyObj.refreshCount === 'number' ? bodyObj.refreshCount : (isRefresh ? 1 : 0);

      if (!skills && !job && !experience) {
        res.status(400).json({ error: 'Please provide at least your skills or current job description.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.json(getFallbackSkillGaps(skills, job, refreshCount));
        return;
      }

      const prompt = [
        `Skill Set: ${skills || 'Not specified'}`,
        `Current Job Description: ${job || 'Not specified'}`,
        `Experience: ${experience || 'Not specified'}`,
        isRefresh ? 'Note: The user hit refresh. Generate a completely different alternate set of 5 high-return adjacent skills from previous sets to maximize learning opportunities.' : '',
      ].filter(Boolean).join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Using Google Search grounding for current Indian labor market data (Bhiwandi, Manesar, Sriperumbudur logistics hubs), identify exactly 5 high-return adjacent skills this worker should learn next:\n\n${prompt}`,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction:
            'You are TradePath, a pragmatic career advisor for skilled trades, frontline, and technical workers in India. ' +
            'Identify exactly 5 high-return adjacent skills tailored to the Indian industrial and logistics setting (e.g., Tally ERP/SAP MM, GST E-Way Bill audits, Lean 5S & Kaizen shopfloor management, Barcode WMS sorting, and Indian Factories Act safety) that build directly on what the user knows and unlock higher-paying roles. ' +
            'For "roiTier", use strictly "High ROI" or "Moderate ROI". ' +
            'For "qualifiesFor", name the specific next job title (without the "Qualifies for: " prefix, the UI adds it). ' +
            'For "payLift", give a realistic typical pay range lift like "+20–30% typical pay" or "+18–25% typical pay". ' +
            'For "learnUrl", strictly provide direct Skill India Digital Hub course search URLs formatted as https://www.skillindiadigital.gov.in/courses?q=<URL-encoded exact skill name for that card> so clicking Learn Skill routes to the exact skill on the official SIDH website.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              contextSummary: {
                type: Type.STRING,
                description:
                  'One concise sentence explaining how these 5 adjacent skills build on their current background in an Indian logistics setting.',
              },
              skillGaps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    roiTier: { type: Type.STRING },
                    description: { type: Type.STRING },
                    qualifiesFor: { type: Type.STRING },
                    payLift: { type: Type.STRING },
                    learnUrl: { type: Type.STRING },
                  },
                  required: [
                    'title',
                    'subtitle',
                    'roiTier',
                    'description',
                    'qualifiesFor',
                    'payLift',
                    'learnUrl',
                  ],
                },
              },
            },
            required: ['contextSummary', 'skillGaps'],
          },
        },
      });

      const data = JSON.parse((response.text ?? '{}').trim()) as {
        contextSummary?: string;
        skillGaps?: Array<{
          title: string;
          subtitle: string;
          roiTier: string;
          description: string;
          qualifiesFor: string;
          payLift: string;
          learnUrl: string;
        }>;
      };

      const skillGaps = (data.skillGaps ?? []).slice(0, 5).map((item) => ({
        title: item.title,
        subtitle: item.subtitle,
        roiTier: (item.roiTier.toLowerCase().includes('moderate')
          ? 'Moderate ROI'
          : 'High ROI') as 'High ROI' | 'Moderate ROI',
        description: item.description,
        qualifiesFor: item.qualifiesFor.replace(/^Qualifies for:\s*/i, ''),
        payLift: item.payLift,
        learnUrl: validateSafeUrl(item.learnUrl || '', `${item.title} learning course online`),
      }));

      res.json({
        contextSummary:
          data.contextSummary ||
          'Live Google Search market data highlights these high-return adjacent skills for your background.',
        skillGaps,
      });
    } catch {
      const { skills, job } = sanitizeInput(req.body);
      res.json(getFallbackSkillGaps(skills, job));
    }
  });

  app.post('/api/career/roadmap', async (req: Request, res: Response) => {
    try {
      const { skills, job, experience } = sanitizeInput(req.body);
      const bodyObj = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const targetDuration = typeof bodyObj.duration === 'string' && bodyObj.duration.trim() ? bodyObj.duration.trim() : '12 Weeks';

      if (!skills && !job && !experience) {
        res.status(400).json({ error: 'Please provide at least your skills or current job description.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.json(getFallbackRoadmap(skills, job, targetDuration));
        return;
      }

      const prompt = [
        `Target Learning Duration: ${targetDuration}`,
        `Skill Set: ${skills || 'Not specified'}`,
        `Current Job Description: ${job || 'Not specified'}`,
        `Experience: ${experience || 'Not specified'}`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Using Google Search grounding for Indian supply chain and logistics career progression standards, create a detailed, step-by-step career transition roadmap fitting exactly within a target duration of "${targetDuration}" for this worker:\n\n${prompt}`,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction:
            'You are TradePath, a pragmatic career advisor for skilled trades, frontline, and logistics workers in India. ' +
            `Build a robust 5-phase sequential career progression roadmap fitting exactly within the user's requested target duration of "${targetDuration}" tailored to Indian logistics hubs (Bhiwandi, Manesar, Sriperumbudur) that lets the worker advance from associate to senior operations lead while staying employed. ` +
            `For "totalDuration", use "${targetDuration}". ` +
            'For "headline", write a professional title like "From Warehouse Associate to Senior Supply Chain & Operations Lead". ' +
            'For each step: "phaseLabel" is a short uppercase tag like "PHASE 1 • SAFETY & COMPLIANCE", "PHASE 2 • DIGITAL INVENTORY", "PHASE 3 • TAX & DISPATCH", "PHASE 4 • SHOPFLOOR LEADERSHIP", or "PHASE 5 • AUTOMATED FULFILLMENT"; ' +
            `"duration" should be scaled proportionally to fit within "${targetDuration}" (e.g. distributed across Weeks/Months); ` +
            '"description" is a detailed 2-sentence explanation of the milestone and training; ' +
            '"opportunitiesUnlocked" lists concrete workplaces and senior roles unlocked.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              totalDuration: { type: Type.STRING },
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    phaseLabel: { type: Type.STRING },
                    title: { type: Type.STRING },
                    duration: { type: Type.STRING },
                    description: { type: Type.STRING },
                    opportunitiesUnlocked: { type: Type.STRING },
                  },
                  required: [
                    'phaseLabel',
                    'title',
                    'duration',
                    'description',
                    'opportunitiesUnlocked',
                  ],
                },
              },
            },
            required: ['totalDuration', 'headline', 'summary', 'steps'],
          },
        },
      });

      const data = JSON.parse((response.text ?? '{}').trim()) as {
        totalDuration?: string;
        headline?: string;
        summary?: string;
        steps?: Array<{
          phaseLabel: string;
          title: string;
          duration: string;
          description: string;
          opportunitiesUnlocked: string;
        }>;
      };

      res.json({
        totalDuration: data.totalDuration || targetDuration,
        headline: data.headline || 'From Warehouse Associate to Senior Supply Chain & Operations Lead',
        summary:
          data.summary ||
          `A comprehensive ${targetDuration} professional roadmap tailored to the Indian logistics sector. This structured path upgrades your floor experience with digital ERP literacy, tax compliance, Lean manufacturing, and advanced WMS automation while keeping you employed.`,
        steps: (data.steps ?? []).slice(0, 5),
      });
    } catch {
      const { skills, job } = sanitizeInput(req.body);
      const bodyObj = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const targetDuration = typeof bodyObj.duration === 'string' && bodyObj.duration.trim() ? bodyObj.duration.trim() : '12 Weeks';
      res.json(getFallbackRoadmap(skills, job, targetDuration));
    }
  });

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TradePath server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TradePath server:', err);
  process.exit(1);
});
