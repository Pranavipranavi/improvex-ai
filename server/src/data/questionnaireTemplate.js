export const DEFAULT_QUESTIONNAIRE = {
  title: 'ImproveX Operational & Customer Experience Assessment',
  description:
    'Structured 1-to-5 assessment across productivity, communication, customer support, project delivery, and operational processes. (1 = Major bottleneck / rarely documented, 5 = Smooth, measurable, consistently executed)',
  isTemplate: true,
  questions: [
    {
      id: 'prod_1',
      section: 'Productivity',
      prompt: 'Teams have clear daily priorities without frequent context switching or manual rework.',
      type: 'scale',
    },
    {
      id: 'prod_2',
      section: 'Productivity',
      prompt: 'Routine handoffs and status updates require minimal manual data entry across spreadsheets or tools.',
      type: 'scale',
    },
    {
      id: 'comm_1',
      section: 'Communication',
      prompt: 'Cross-department handoffs (e.g., Sales to Operations or Operations to Support) include complete information.',
      type: 'scale',
    },
    {
      id: 'comm_2',
      section: 'Communication',
      prompt: 'Escalations and blockers are surfaced early before customer SLAs are missed.',
      type: 'scale',
    },
    {
      id: 'supp_1',
      section: 'Customer Support',
      prompt: 'Customer support agents have accurate, real-time visibility into order or service status.',
      type: 'scale',
    },
    {
      id: 'supp_2',
      section: 'Customer Support',
      prompt: 'First-response and resolution times consistently meet stated customer expectations.',
      type: 'scale',
    },
    {
      id: 'deliv_1',
      section: 'Project Delivery',
      prompt: 'Deliverables and customer orders are completed on schedule without last-minute firefighting.',
      type: 'scale',
    },
    {
      id: 'deliv_2',
      section: 'Project Delivery',
      prompt: 'Blockers during delivery or fulfillment are tracked with clear owners and deadlines.',
      type: 'scale',
    },
    {
      id: 'ops_1',
      section: 'Operational Processes',
      prompt: 'Standard operating procedures (SOPs) are written, up to date, and easy for new staff to follow.',
      type: 'scale',
    },
    {
      id: 'ops_2',
      section: 'Operational Processes',
      prompt: 'Quality checks catch errors before work reaches the customer.',
      type: 'scale',
    },
    {
      id: 'open_1',
      section: 'Operational Processes',
      prompt: 'Describe the single biggest operational bottleneck or recurring customer complaint this quarter.',
      type: 'text',
    },
  ],
};
