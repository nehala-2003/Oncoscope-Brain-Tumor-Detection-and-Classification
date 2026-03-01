// Direct database reseed script for educational resources
import dotenv from 'dotenv';
dotenv.config();

import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { educationalResources } from '../shared/schema.js';
import { randomUUID } from 'crypto';

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error('DATABASE_URL not set');
  process.exit(1);
}

const pool = new Pool({ connectionString });
const db = drizzle(pool);

async function reseedEducationalResources() {
  console.log('Clearing existing educational resources...');
  await db.delete(educationalResources);
  
  console.log('Seeding new educational resources...');
  
  const resources = [
    // ==================== GLIOMA RESOURCES ====================
    {
      id: randomUUID(),
      title: "Understanding Gliomas",
      description: "Learn about gliomas - the most common type of brain tumor",
      content: `Gliomas are tumors that arise from glial cells in the brain. They account for about 30% of all brain tumors.

**Types of Gliomas:**
- Astrocytomas: Develop from star-shaped cells
- Oligodendrogliomas: Develop from cells that make myelin
- Ependymomas: Develop from cells lining the ventricles

**Treatment Options:**
- Surgery to remove the tumor
- Radiation therapy
- Chemotherapy
- Targeted drug therapy

**What to Expect:**
Your medical team will create a personalized treatment plan based on the tumor's location, size, and grade.`,
      category: "glioma",
      resourceType: "article",
      readingTime: 5,
      iconClass: "fas fa-brain",
    },
    {
      id: randomUUID(),
      title: "Glioma Treatment Overview - Mayo Clinic",
      description: "Comprehensive guide to glioma diagnosis and treatment options from Mayo Clinic",
      content: `This resource from Mayo Clinic provides detailed information about glioma treatment approaches.

**Diagnostic Methods:**
- MRI and CT scans
- PET scans for metabolic activity
- Biopsy for tumor grading
- Neurological examinations

**Treatment Approaches:**
- Surgical resection (craniotomy)
- Temozolomide chemotherapy
- Radiation therapy (IMRT, proton therapy)
- Electric field therapy (TTFields)
- Clinical trials for new treatments

**Living with Glioma:**
- Regular monitoring and follow-up
- Rehabilitation services
- Support for cognitive changes
- Managing treatment side effects`,
      category: "glioma",
      resourceType: "external_link",
      externalUrl: "https://www.mayoclinic.org/diseases-conditions/glioma/diagnosis-treatment/drc-20350255",
      source: "Mayo Clinic",
      readingTime: 10,
      iconClass: "fas fa-hospital",
    },
    {
      id: randomUUID(),
      title: "What is a Glioma? - Brain Tumor Explained",
      description: "Educational video explaining gliomas, their types, and treatment approaches",
      content: `This video provides a clear explanation of gliomas, including:

- What glial cells are and their function
- Different types of gliomas and their grades
- Common symptoms and how they develop
- Modern treatment approaches and outcomes
- What to expect during your treatment journey

Watch this video to better understand your diagnosis and the path forward.`,
      category: "glioma",
      resourceType: "video",
      videoUrl: "https://www.youtube.com/embed/E5wGfPdBx-4",
      thumbnailUrl: "https://img.youtube.com/vi/E5wGfPdBx-4/maxresdefault.jpg",
      readingTime: 8,
      iconClass: "fas fa-play-circle",
    },
    {
      id: randomUUID(),
      title: "Living with Glioma: Patient Stories",
      description: "Real stories from glioma survivors sharing their experiences and hope",
      content: `Hearing from others who have walked this path can provide comfort and inspiration.

**What You'll Learn:**
- How patients first discovered their diagnosis
- Their treatment experiences and decisions
- Tips for managing daily life during treatment
- Finding strength through community support
- Messages of hope for newly diagnosed patients

**Remember:**
Every journey is unique, but you are not alone. Many have faced this challenge and found their way through.`,
      category: "glioma",
      resourceType: "video",
      videoUrl: "https://www.youtube.com/embed/UyJ8P21Cqfk",
      thumbnailUrl: "https://img.youtube.com/vi/UyJ8P21Cqfk/maxresdefault.jpg",
      readingTime: 15,
      iconClass: "fas fa-users",
    },
    {
      id: randomUUID(),
      title: "Glioma Grading and Prognosis",
      description: "Understanding WHO grades and what they mean for your treatment",
      content: `Brain tumors are classified using the WHO grading system, which helps determine treatment approaches.

**WHO Grading System:**

**Grade 1 (Low-grade):**
- Slow-growing, well-defined
- Often curable with surgery alone
- Best prognosis

**Grade 2 (Low-grade):**
- Slow-growing but can recur
- May require monitoring or treatment
- Good long-term outcomes possible

**Grade 3 (High-grade):**
- Faster growing, more aggressive
- Requires multimodal treatment
- Regular monitoring essential

**Grade 4 (High-grade - Glioblastoma):**
- Most aggressive form
- Intensive treatment approach
- Ongoing research for new treatments

**Important:**
Grade is just one factor. Your overall health, age, and tumor location also influence outcomes.`,
      category: "glioma",
      resourceType: "article",
      readingTime: 7,
      iconClass: "fas fa-chart-bar",
    },
    {
      id: randomUUID(),
      title: "National Brain Tumor Society - Glioma Resources",
      description: "Comprehensive resources and support from NBTS for glioma patients",
      content: `The National Brain Tumor Society provides extensive resources for glioma patients and caregivers.

**Available Resources:**
- Treatment information guides
- Clinical trial finder
- Patient navigation support
- Research updates and news
- Webinars and educational events

**Support Programs:**
- Peer-to-peer connections
- Caregiver resources
- Financial assistance information
- Advocacy opportunities

Visit their website for comprehensive support throughout your journey.`,
      category: "glioma",
      resourceType: "external_link",
      externalUrl: "https://braintumor.org/brain-tumors/types/glioma/",
      source: "National Brain Tumor Society",
      readingTime: 5,
      iconClass: "fas fa-hands-helping",
    },
    {
      id: randomUUID(),
      title: "Glioma Surgery: What to Expect",
      description: "Detailed guide on brain tumor surgery preparation and recovery",
      content: `Understanding what happens during glioma surgery can help reduce anxiety and prepare you.

**Before Surgery:**
- Pre-operative testing (blood work, imaging)
- Meeting with your surgical team
- Discussion of risks and benefits
- Planning for recovery and help at home

**During Surgery:**
- General anesthesia
- Craniotomy (opening in skull)
- Tumor removal with precision techniques
- Awake surgery may be used for tumors near speech/motor areas

**After Surgery:**
- ICU monitoring (typically 24-48 hours)
- Hospital stay of 3-7 days
- Gradual return to activities
- Follow-up imaging to assess results

**Recovery Timeline:**
- Week 1-2: Rest and wound healing
- Week 3-6: Gradual activity increase
- Month 2-3: Return to many normal activities
- Ongoing: Regular follow-up appointments`,
      category: "glioma",
      resourceType: "article",
      readingTime: 10,
      iconClass: "fas fa-procedures",
    },
    {
      id: randomUUID(),
      title: "Temozolomide (Temodar) Chemotherapy Guide",
      description: "Understanding the most common chemotherapy for gliomas",
      content: `Temozolomide (brand name Temodar) is the most commonly used chemotherapy for gliomas.

**How It Works:**
- Oral chemotherapy (capsule form)
- Crosses the blood-brain barrier
- Damages tumor cell DNA to stop growth
- Often combined with radiation

**Treatment Schedule:**
- During radiation: Daily low dose
- After radiation: 5 days per month for 6-12 cycles
- Usually taken at bedtime

**Managing Side Effects:**
- Nausea: Anti-nausea medications help
- Fatigue: Rest when needed
- Low blood counts: Regular blood tests to monitor
- Constipation: Stay hydrated, eat fiber

**Tips for Success:**
- Take on empty stomach (2 hours after eating)
- Stay hydrated
- Report side effects to your team
- Don't open or crush capsules`,
      category: "glioma",
      resourceType: "article",
      source: "American Cancer Society",
      readingTime: 8,
      iconClass: "fas fa-pills",
    },

    // ==================== MENINGIOMA RESOURCES ====================
    {
      id: randomUUID(),
      title: "Understanding Meningiomas",
      description: "Learn about meningiomas and their treatment",
      content: `Meningiomas are tumors that develop from the meninges, the protective membranes surrounding the brain and spinal cord.

**Key Facts:**
- Most meningiomas (about 80%) are benign
- They grow slowly and may not require immediate treatment
- More common in women and older adults

**Symptoms:**
- Headaches
- Vision problems
- Hearing loss or ringing in ears
- Memory problems

**Treatment Options:**
- Observation (watchful waiting)
- Surgery
- Radiation therapy

**Outlook:**
Many meningiomas can be successfully treated, and some may only need monitoring.`,
      category: "meningioma",
      resourceType: "article",
      readingTime: 5,
      iconClass: "fas fa-brain",
    },
    {
      id: randomUUID(),
      title: "Meningioma Treatment - Johns Hopkins",
      description: "Expert information on meningioma diagnosis and treatment from Johns Hopkins",
      content: `Johns Hopkins Medicine provides world-renowned expertise in meningioma treatment.

**Diagnostic Approach:**
- High-resolution MRI imaging
- Angiography for blood vessel assessment
- Functional MRI for surgical planning
- Genetic testing when appropriate

**Treatment Options:**
- Active surveillance for small, asymptomatic tumors
- Microsurgical resection
- Stereotactic radiosurgery (Gamma Knife, CyberKnife)
- Fractionated radiation therapy
- Embolization before surgery

**Specialized Care:**
- Skull base surgery expertise
- Minimally invasive approaches
- Preservation of neurological function`,
      category: "meningioma",
      resourceType: "external_link",
      externalUrl: "https://www.hopkinsmedicine.org/health/conditions-and-diseases/meningioma",
      source: "Johns Hopkins Medicine",
      readingTime: 10,
      iconClass: "fas fa-hospital",
    },
    {
      id: randomUUID(),
      title: "What is a Meningioma? - Neurosurgery Explained",
      description: "Video explanation of meningiomas by neurosurgery experts",
      content: `This educational video covers essential information about meningiomas:

- What meninges are and their protective function
- How meningiomas develop and grow
- Why most meningiomas are benign
- When treatment is necessary vs. observation
- Surgical approaches and expected outcomes

Understanding your diagnosis is the first step toward informed decision-making.`,
      category: "meningioma",
      resourceType: "video",
      videoUrl: "https://www.youtube.com/embed/xGM39q2VFEE",
      thumbnailUrl: "https://img.youtube.com/vi/xGM39q2VFEE/maxresdefault.jpg",
      readingTime: 10,
      iconClass: "fas fa-play-circle",
    },
    {
      id: randomUUID(),
      title: "Meningioma Grades and Types",
      description: "Understanding the different grades and locations of meningiomas",
      content: `Meningiomas are classified by grade and location, which influences treatment decisions.

**WHO Grades:**

**Grade I (Benign) - 80% of cases:**
- Slow-growing
- Well-defined borders
- Low recurrence rate after complete removal
- Best prognosis

**Grade II (Atypical) - 15-20% of cases:**
- Faster growing
- Higher chance of recurrence
- May require additional treatment after surgery

**Grade III (Anaplastic/Malignant) - 1-3% of cases:**
- Aggressive growth
- Requires comprehensive treatment
- Close monitoring essential

**Common Locations:**
- Convexity (over brain surface)
- Parasagittal (near midline)
- Sphenoid wing (behind eyes)
- Posterior fossa (back of head)
- Spinal meningiomas

Location affects symptoms and surgical approach.`,
      category: "meningioma",
      resourceType: "article",
      readingTime: 6,
      iconClass: "fas fa-sitemap",
    },
    {
      id: randomUUID(),
      title: "Watchful Waiting for Meningiomas",
      description: "When observation is the right choice for meningioma management",
      content: `Not all meningiomas require immediate treatment. Active surveillance (watchful waiting) may be appropriate.

**When Observation is Recommended:**
- Small, asymptomatic tumors
- Incidental findings on imaging
- Elderly patients or those with health concerns
- Tumors in challenging locations

**What Observation Involves:**
- Regular MRI scans (typically every 6-12 months initially)
- Monitoring for new or changing symptoms
- Baseline neurological assessments
- Gradual extension of scan intervals if stable

**Signs That May Indicate Need for Treatment:**
- Tumor growth on imaging
- New or worsening symptoms
- Increasing brain swelling
- Changes in tumor characteristics

**Benefits of Observation:**
- Avoids unnecessary surgery
- No treatment side effects
- Many tumors remain stable for years
- Treatment can begin if needed

**Remember:**
Watchful waiting is an active process, not neglect. Your care team monitors you closely.`,
      category: "meningioma",
      resourceType: "article",
      readingTime: 7,
      iconClass: "fas fa-eye",
    },
    {
      id: randomUUID(),
      title: "Gamma Knife Radiosurgery for Meningioma",
      description: "Non-invasive treatment option for meningiomas",
      content: `Gamma Knife radiosurgery is a precise, non-invasive treatment option for certain meningiomas.

**What is Gamma Knife?**
- Highly focused radiation beams
- Treats tumor while sparing surrounding tissue
- Outpatient procedure (no incision)
- Single treatment session

**When It's Used:**
- Small to medium-sized meningiomas (typically <3cm)
- Tumors in difficult surgical locations
- Recurrent tumors after surgery
- Patients who cannot have surgery
- Residual tumor after incomplete resection

**The Procedure:**
- Head frame placement (with local anesthesia)
- MRI for precise targeting
- Treatment planning by team
- Treatment delivery (30-60 minutes)
- Frame removal and home same day

**Expected Results:**
- Tumor control in 90%+ of cases
- Gradual tumor shrinkage over months/years
- Low risk of side effects

**Recovery:**
- Resume normal activities within 1-2 days
- Mild headache at frame sites (temporary)
- Follow-up imaging to monitor response`,
      category: "meningioma",
      resourceType: "article",
      source: "American Association of Neurological Surgeons",
      readingTime: 8,
      iconClass: "fas fa-crosshairs",
    },
    {
      id: randomUUID(),
      title: "Life After Meningioma Surgery",
      description: "Patient experiences and recovery stories after meningioma treatment",
      content: `Hear from patients who have undergone meningioma surgery and their recovery journeys.

**Topics Covered:**
- Pre-surgery concerns and preparation
- Hospital experience and immediate recovery
- Managing post-operative symptoms
- Returning to work and daily activities
- Long-term outcomes and quality of life

**Common Recovery Experiences:**
- Fatigue that improves over weeks
- Temporary hair loss at incision site
- Gradual return of energy and focus
- Appreciation for support systems
- Finding new perspectives on life

**Tips from Survivors:**
- Be patient with your recovery
- Accept help from family and friends
- Celebrate small milestones
- Stay connected with your medical team
- Join a support group for understanding`,
      category: "meningioma",
      resourceType: "video",
      videoUrl: "https://www.youtube.com/embed/FqMD1dqYp1E",
      thumbnailUrl: "https://img.youtube.com/vi/FqMD1dqYp1E/maxresdefault.jpg",
      readingTime: 12,
      iconClass: "fas fa-heart",
    },

    // ==================== PITUITARY TUMOR RESOURCES ====================
    {
      id: randomUUID(),
      title: "Understanding Pituitary Tumors",
      description: "Learn about pituitary adenomas and treatment options",
      content: `Pituitary tumors, also called pituitary adenomas, develop in the pituitary gland at the base of the brain.

**Key Facts:**
- Most pituitary tumors are benign
- They can affect hormone production
- Often discovered during imaging for other conditions

**Types:**
- Functioning tumors: Produce excess hormones
- Non-functioning tumors: Don't produce hormones

**Symptoms may include:**
- Headaches
- Vision problems
- Fatigue
- Hormonal imbalances

**Treatment Options:**
- Medication to control hormone levels
- Surgery (often minimally invasive)
- Radiation therapy

**Outlook:**
Most pituitary tumors can be effectively managed with treatment.`,
      category: "pituitary",
      resourceType: "article",
      readingTime: 5,
      iconClass: "fas fa-brain",
    },
    {
      id: randomUUID(),
      title: "Pituitary Tumors - UCLA Health",
      description: "Expert information on pituitary tumor treatment from UCLA's Pituitary Center",
      content: `UCLA's Pituitary Center is one of the leading programs for pituitary tumor treatment.

**Comprehensive Care Includes:**
- Expert endocrinology evaluation
- Advanced neuro-ophthalmology assessment
- State-of-the-art surgical techniques
- Multidisciplinary tumor board review

**Treatment Expertise:**
- Endonasal transsphenoidal surgery
- Endoscopic approaches
- Medical management of hormone-secreting tumors
- Radiation therapy options

**Specialized Services:**
- Hormone replacement management
- Fertility preservation
- Visual field monitoring
- Long-term follow-up care`,
      category: "pituitary",
      resourceType: "external_link",
      externalUrl: "https://www.uclahealth.org/medical-services/pituitary",
      source: "UCLA Health",
      readingTime: 8,
      iconClass: "fas fa-hospital",
    },
    {
      id: randomUUID(),
      title: "Pituitary Gland and Tumors Explained",
      description: "Educational video about pituitary function and tumor types",
      content: `Learn about the pituitary gland and how tumors affect its function.

**Video Topics:**
- The pituitary gland's role as the "master gland"
- How pituitary tumors develop
- Different types of pituitary adenomas
- Symptoms based on tumor type and size
- Treatment options and success rates

**Key Information:**
- Understanding hormone imbalances
- Why vision is affected
- Modern surgical techniques
- Long-term management strategies`,
      category: "pituitary",
      resourceType: "video",
      videoUrl: "https://www.youtube.com/embed/eQjLMQ5VxIw",
      thumbnailUrl: "https://img.youtube.com/vi/eQjLMQ5VxIw/maxresdefault.jpg",
      readingTime: 12,
      iconClass: "fas fa-play-circle",
    },
    {
      id: randomUUID(),
      title: "Types of Functioning Pituitary Tumors",
      description: "Understanding hormone-secreting pituitary adenomas",
      content: `Functioning pituitary tumors produce excess hormones, causing specific symptoms.

**Prolactinomas (Most Common):**
- Produce excess prolactin
- Symptoms: Irregular periods, fertility issues, breast discharge
- Often treated with medication alone (cabergoline, bromocriptine)
- High success rate with medical therapy

**Growth Hormone-Secreting Tumors:**
- Cause acromegaly in adults
- Symptoms: Enlarged hands/feet, facial changes, joint pain
- Treatment: Surgery, medication, radiation
- Early treatment prevents complications

**ACTH-Secreting Tumors (Cushing's Disease):**
- Cause excess cortisol production
- Symptoms: Weight gain, moon face, diabetes, high blood pressure
- Treatment: Usually surgical removal
- Careful post-operative hormone management needed

**TSH-Secreting Tumors (Rare):**
- Cause hyperthyroidism
- Treatment: Surgery or medical management

**Gonadotropin-Secreting Tumors (Rare):**
- Usually don't cause hormone-related symptoms
- Treated based on size and compression effects`,
      category: "pituitary",
      resourceType: "article",
      readingTime: 8,
      iconClass: "fas fa-flask",
    },
    {
      id: randomUUID(),
      title: "Transsphenoidal Surgery for Pituitary Tumors",
      description: "Minimally invasive approach through the nose to remove pituitary tumors",
      content: `Transsphenoidal surgery is the most common approach for pituitary tumor removal.

**What is Transsphenoidal Surgery?**
- Approach through the nose and sinuses
- No visible incisions on head or face
- Reaches pituitary through sphenoid sinus
- Uses endoscope for visualization

**Benefits:**
- Minimally invasive
- Shorter hospital stay (1-3 days)
- Faster recovery than open surgery
- No visible scars
- High success rates

**The Procedure:**
- General anesthesia
- Endoscope inserted through nostril
- Tumor removed with specialized instruments
- Skull base reconstructed
- Nasal packing placed temporarily

**Recovery:**
- Hospital stay: 1-3 days
- Return to work: 2-4 weeks
- Avoid strenuous activity: 4-6 weeks
- Temporary nasal congestion expected
- Hormone levels monitored closely

**Success Rates:**
- Non-functioning tumors: 80-90% tumor removal
- Hormone-secreting tumors: Cure rates vary by type
- Vision improvement in most patients with visual symptoms`,
      category: "pituitary",
      resourceType: "article",
      source: "Pituitary Society",
      readingTime: 9,
      iconClass: "fas fa-procedures",
    },
    {
      id: randomUUID(),
      title: "The Pituitary Network Association",
      description: "Support organization for pituitary disorder patients",
      content: `The Pituitary Network Association provides resources and support for patients with pituitary conditions.

**Available Resources:**
- Educational materials and publications
- Doctor referral database
- Webinars and educational events
- Research updates and news

**Support Services:**
- Patient support groups (in-person and online)
- Caregiver resources
- Peer-to-peer connections
- Annual patient conference

**Online Community:**
- Discussion forums
- Ask the Expert sessions
- Patient stories and experiences
- Newsletter with latest updates

Join the community to connect with others who understand your journey.`,
      category: "pituitary",
      resourceType: "external_link",
      externalUrl: "https://pituitary.org/",
      source: "Pituitary Network Association",
      readingTime: 5,
      iconClass: "fas fa-users",
    },
    {
      id: randomUUID(),
      title: "Hormone Replacement After Pituitary Surgery",
      description: "Managing hormone therapy following pituitary tumor treatment",
      content: `After pituitary surgery, you may need hormone replacement therapy.

**Why Hormone Replacement May Be Needed:**
- Surgery may affect normal pituitary function
- Some hormone deficiencies require lifelong treatment
- Others may recover over time
- Regular monitoring ensures proper dosing

**Common Hormone Replacements:**

**Cortisol (Hydrocortisone/Prednisone):**
- Critical for stress response
- Must be increased during illness or surgery
- Carry emergency injection and medical alert card

**Thyroid Hormone (Levothyroxine):**
- Regulates metabolism
- Once-daily pill
- Regular blood tests to monitor levels

**Growth Hormone:**
- May be recommended for some patients
- Daily injection
- Benefits bone health, energy, and body composition

**Sex Hormones:**
- Testosterone for men
- Estrogen/progesterone for women
- Important for bone health and wellbeing

**Desmopressin (DDAVP):**
- For diabetes insipidus (water balance)
- If damaged during surgery
- Spray, tablet, or injection

**Important Tips:**
- Never skip cortisol medication
- Keep medications with you when traveling
- Wear medical alert identification
- Inform all doctors about your condition`,
      category: "pituitary",
      resourceType: "article",
      readingTime: 10,
      iconClass: "fas fa-pills",
    },
    {
      id: randomUUID(),
      title: "Pituitary Tumor Patient Stories",
      description: "Real experiences from patients with pituitary tumors",
      content: `Hear from others who have been diagnosed with pituitary tumors.

**Stories Include:**
- Discovery and diagnosis journey
- Choosing the right treatment team
- Surgical experiences and recovery
- Managing hormone replacement
- Life after treatment

**Common Themes:**
- Initial surprise at diagnosis
- Relief at finding specialized care
- Success with minimally invasive surgery
- Learning to manage new normal
- Finding community with other patients

These stories offer hope and practical insights for your journey.`,
      category: "pituitary",
      resourceType: "video",
      videoUrl: "https://www.youtube.com/embed/dq-fkMU0CRc",
      thumbnailUrl: "https://img.youtube.com/vi/dq-fkMU0CRc/maxresdefault.jpg",
      readingTime: 15,
      iconClass: "fas fa-heart",
    },

    // ==================== SUPPORT RESOURCES ====================
    {
      id: randomUUID(),
      title: "Managing Stress and Anxiety",
      description: "Coping strategies for emotional wellbeing",
      content: `Managing stress is an important part of your healing journey.

**Common Feelings:**
It's normal to experience:
- Anxiety about the future
- Fear and uncertainty
- Sadness or depression
- Anger or frustration

**Coping Strategies:**

**Relaxation Techniques:**
- Deep breathing exercises
- Progressive muscle relaxation
- Meditation and mindfulness
- Guided imagery

**Support Systems:**
- Talk to family and friends
- Join a support group
- Consider professional counseling
- Connect with other patients

**Lifestyle Tips:**
- Maintain a routine
- Get adequate sleep
- Stay physically active
- Limit caffeine and alcohol
- Practice gratitude

**When to Seek Help:**
If feelings of anxiety or depression persist, talk to your healthcare team. Professional support is available and helpful.

**Remember:** Taking care of your mental health is just as important as physical health.`,
      category: "support",
      resourceType: "article",
      readingTime: 7,
      iconClass: "fas fa-heart",
    },
    {
      id: randomUUID(),
      title: "American Brain Tumor Association Support",
      description: "Comprehensive support services for brain tumor patients",
      content: `The American Brain Tumor Association (ABTA) offers extensive support services.

**Support Programs:**
- CareLine: One-on-one support by phone/email
- Peer-to-peer mentoring programs
- Social worker consultations
- Support group connections

**Educational Resources:**
- Free publications and brochures
- Webinars and online education
- Treatment information
- Clinical trial resources

**Practical Assistance:**
- Financial aid information
- Travel assistance programs
- Insurance guidance
- Workplace accommodations

**Community:**
- Online patient forums
- Local support groups
- Annual national conference
- Advocacy opportunities

Contact ABTA to connect with their support services.`,
      category: "support",
      resourceType: "external_link",
      externalUrl: "https://www.abta.org/",
      source: "American Brain Tumor Association",
      readingTime: 5,
      iconClass: "fas fa-hands-helping",
    },
    {
      id: randomUUID(),
      title: "Brain Tumor Support Groups",
      description: "Find connection and understanding with others facing similar challenges",
      content: `Support groups can provide invaluable connection during your journey.

**Benefits of Support Groups:**
- Connect with others who understand
- Share experiences and tips
- Reduce feelings of isolation
- Learn from others' journeys
- Give and receive encouragement

**Types of Groups:**
- In-person local groups
- Online virtual meetings
- Diagnosis-specific groups
- Caregiver support groups
- Young adult groups

**Finding a Group:**
- Ask your treatment center
- Contact ABTA or NBTS
- Search online directories
- Check hospital social work services
- Look for virtual options

**What to Expect:**
- Welcoming environment
- Confidential sharing
- No pressure to participate
- Professional facilitation (often)
- Educational components

**Getting Started:**
It's normal to feel nervous at first. Most people find great comfort in connecting with others who truly understand.`,
      category: "support",
      resourceType: "article",
      readingTime: 6,
      iconClass: "fas fa-users",
    },
    {
      id: randomUUID(),
      title: "Caring for the Caregiver",
      description: "Resources and support for those caring for brain tumor patients",
      content: `Caregivers need care too. Supporting a loved one with a brain tumor is both rewarding and challenging.

**Common Caregiver Challenges:**
- Physical exhaustion
- Emotional stress and grief
- Financial strain
- Social isolation
- Balancing responsibilities

**Self-Care Strategies:**
- Accept help from others
- Take regular breaks
- Maintain your own health appointments
- Stay connected with friends
- Set realistic expectations

**Practical Tips:**
- Organize a care team
- Use meal delivery services
- Keep a medication and appointment log
- Communicate with the medical team
- Plan for respite care

**Getting Support:**
- Caregiver support groups
- Individual counseling
- Online communities
- Respite care services
- Family and Medical Leave Act (FMLA)

**Remember:**
You cannot pour from an empty cup. Taking care of yourself helps you better care for your loved one.`,
      category: "support",
      resourceType: "article",
      readingTime: 7,
      iconClass: "fas fa-hand-holding-heart",
    },
    {
      id: randomUUID(),
      title: "Meditation for Brain Tumor Patients",
      description: "Guided meditation and mindfulness for healing and peace",
      content: `Meditation can be a powerful tool for managing stress and promoting wellbeing.

**Benefits of Meditation:**
- Reduces anxiety and stress
- Improves sleep quality
- Enhances emotional wellbeing
- May reduce perception of pain
- Promotes sense of calm and control

**Getting Started:**
- Find a quiet, comfortable space
- Start with just 5 minutes daily
- Use guided meditation apps or videos
- Focus on breath awareness
- Be patient with yourself

**Recommended Practices:**
- Body scan meditation
- Loving-kindness meditation
- Breath awareness
- Visualization for healing
- Mindful movement (gentle yoga)

This video provides a gentle guided meditation designed for those facing health challenges.`,
      category: "support",
      resourceType: "video",
      videoUrl: "https://www.youtube.com/embed/ZToicYcHIOU",
      thumbnailUrl: "https://img.youtube.com/vi/ZToicYcHIOU/maxresdefault.jpg",
      readingTime: 20,
      iconClass: "fas fa-spa",
    },
    {
      id: randomUUID(),
      title: "Financial Resources for Brain Tumor Patients",
      description: "Navigating costs and finding financial assistance",
      content: `Treatment costs can be overwhelming. Here are resources to help.

**Insurance Navigation:**
- Review your policy carefully
- Understand prior authorization requirements
- Appeal denied claims
- Ask about case managers

**Financial Assistance Programs:**
- Hospital charity care programs
- Pharmaceutical patient assistance
- Disease-specific foundations
- Government programs (Medicare, Medicaid, SSI/SSDI)

**Helpful Organizations:**
- Patient Advocate Foundation
- CancerCare
- The SAMFund (young adults)
- HealthWell Foundation
- Needy Meds (medication assistance)

**Workplace Resources:**
- Family and Medical Leave Act (FMLA)
- Short-term and long-term disability
- Employee Assistance Programs
- Workplace accommodations

**Reducing Costs:**
- Ask about generic medications
- Request itemized bills
- Negotiate payment plans
- Seek out clinical trials (treatment often covered)

**Get Help:**
Hospital social workers can connect you with resources. Don't hesitate to ask.`,
      category: "support",
      resourceType: "article",
      readingTime: 8,
      iconClass: "fas fa-dollar-sign",
    },

    // ==================== TREATMENT RESOURCES ====================
    {
      id: randomUUID(),
      title: "Radiation Therapy for Brain Tumors",
      description: "Understanding radiation treatment options and what to expect",
      content: `Radiation therapy is a common treatment for many brain tumors.

**Types of Radiation:**

**External Beam Radiation:**
- IMRT (Intensity-Modulated Radiation Therapy)
- Proton therapy (less damage to surrounding tissue)
- 3D conformal radiation

**Stereotactic Radiosurgery:**
- Gamma Knife
- CyberKnife
- LINAC-based radiosurgery
- High doses in 1-5 sessions

**What to Expect:**
- Initial consultation and planning
- Custom mask fitting
- Simulation CT/MRI for planning
- Daily treatments (for conventional radiation)
- Each session lasts 15-30 minutes

**Common Side Effects:**
- Fatigue (most common)
- Hair loss in treatment area
- Skin irritation
- Headaches
- Nausea (usually mild)

**Managing Side Effects:**
- Rest when needed
- Gentle scalp care
- Stay hydrated
- Report concerns to your team

Most side effects improve after treatment ends.`,
      category: "treatment",
      resourceType: "article",
      readingTime: 8,
      iconClass: "fas fa-radiation",
    },
    {
      id: randomUUID(),
      title: "Clinical Trials for Brain Tumors",
      description: "Understanding research studies and how to participate",
      content: `Clinical trials offer access to new treatments and advance research.

**What Are Clinical Trials?**
- Research studies testing new treatments
- Carefully monitored for safety
- May offer cutting-edge therapies
- Contribute to future treatments

**Types of Trials:**
- Treatment trials (new drugs, combinations)
- Prevention trials
- Diagnostic trials
- Quality of life studies

**Finding Trials:**
- ClinicalTrials.gov
- National Cancer Institute
- Your treatment center
- Brain tumor organizations
- Pharmaceutical company websites

**Questions to Ask:**
- What is the purpose of the study?
- What treatment would I receive?
- What are the potential risks and benefits?
- What tests and visits are required?
- Will costs be covered?

**Important Points:**
- Participation is voluntary
- You can withdraw at any time
- Standard care is always an option
- You'll be closely monitored
- There may be extra visits and tests

**Consider:**
Clinical trials are not just "last resorts." Many are open to newly diagnosed patients and offer promising new options.`,
      category: "treatment",
      resourceType: "external_link",
      externalUrl: "https://www.cancer.gov/about-cancer/treatment/clinical-trials",
      source: "National Cancer Institute",
      readingTime: 10,
      iconClass: "fas fa-flask",
    },
    {
      id: randomUUID(),
      title: "Preparing for Brain Tumor Surgery",
      description: "What to expect before, during, and after brain surgery",
      content: `Being prepared for surgery can help reduce anxiety.

**Before Surgery:**
- Pre-operative testing (blood work, imaging)
- Medication review (you may need to stop some)
- No eating or drinking after midnight
- Arrange transportation and help at home
- Pack comfort items for hospital stay

**Questions for Your Surgeon:**
- What approach will you use?
- How long will surgery take?
- What are the specific risks?
- What will recovery look like?
- When can I expect to go home?

**Day of Surgery:**
- Arrive at scheduled time
- IV placement and monitoring
- Meet anesthesia team
- Surgery duration varies (2-8+ hours)
- Family updated during procedure

**After Surgery:**
- ICU or recovery room monitoring
- Close neurological checks
- Pain management
- Gradual mobility
- Hospital stay typically 3-7 days

**At Home:**
- Rest is essential
- Keep incision clean and dry
- Take medications as prescribed
- Attend all follow-up appointments
- Call immediately for fever, worsening headache, or new symptoms`,
      category: "treatment",
      resourceType: "article",
      readingTime: 9,
      iconClass: "fas fa-procedures",
    },
    {
      id: randomUUID(),
      title: "Nutrition During Treatment",
      description: "Foods that support your recovery and healing",
      content: `Proper nutrition plays a crucial role in your treatment and recovery.

**Key Nutrition Tips:**

**Foods to Include:**
- Lean proteins (chicken, fish, beans, eggs)
- Colorful fruits and vegetables
- Whole grains
- Healthy fats (olive oil, avocados, nuts)
- Plenty of water

**Foods to Limit:**
- Processed foods
- Sugary drinks
- Excessive red meat
- Alcohol

**Managing Treatment Side Effects:**
- For nausea: Try ginger tea, crackers, small meals
- For fatigue: Iron-rich foods, B-vitamins
- For appetite loss: Eat smaller, frequent meals

**Hydration:**
- Aim for 8-10 glasses of water daily
- Include soups and smoothies

Always consult with your healthcare team before making significant dietary changes.`,
      category: "treatment",
      resourceType: "article",
      readingTime: 8,
      iconClass: "fas fa-utensils",
    },
    {
      id: randomUUID(),
      title: "Understanding Your Brain MRI",
      description: "Learn how to understand your brain imaging results",
      content: `Understanding your MRI can help you participate in your care.

**What an MRI Shows:**
- Brain structure in detail
- Tumor location and size
- Relationship to important brain areas
- Swelling (edema)
- Changes over time

**Common MRI Terms:**

**T1 and T2 Images:**
- Different views of brain tissue
- Show different characteristics
- Tumors appear differently on each

**Contrast Enhancement:**
- Gadolinium dye shows blood vessels
- Highlights active tumor areas
- Helps distinguish tumor from swelling

**FLAIR Images:**
- Shows swelling clearly
- Helps define tumor boundaries
- Monitors treatment response

**What to Ask:**
- What does my MRI show?
- How big is the tumor?
- What areas might be affected?
- How does this compare to previous scans?

**Tracking Your Scans:**
- Keep copies of all imaging
- Note dates and locations
- Bring comparison images to appointments
- Ask for a copy of radiology reports

Your medical team will explain what your specific images mean for your care.`,
      category: "treatment",
      resourceType: "article",
      readingTime: 7,
      iconClass: "fas fa-x-ray",
    },
    {
      id: randomUUID(),
      title: "Preparing for Medical Appointments",
      description: "Make the most of your doctor visits",
      content: `Being prepared for appointments helps you get the most from your healthcare team.

**Before Your Appointment:**
- Write down questions in advance
- Keep a symptom diary
- List all medications (including supplements)
- Bring a family member or friend for support

**Questions to Ask:**
- What type of tumor do I have?
- What treatment options are available?
- What are the potential side effects?
- How will this affect my daily life?
- What symptoms should I watch for?

**During the Appointment:**
- Take notes or record (with permission)
- Ask for clarification if needed
- Be honest about symptoms and concerns
- Discuss your goals and preferences

**After the Appointment:**
- Review your notes
- Follow up on any tests or referrals
- Keep copies of important documents
- Schedule follow-up appointments

**Remember:** Your healthcare team wants to help. Don't hesitate to ask questions!`,
      category: "treatment",
      resourceType: "article",
      readingTime: 5,
      iconClass: "fas fa-clipboard-list",
    },
  ];

  for (const resource of resources) {
    await db.insert(educationalResources).values(resource);
  }
  
  console.log(`Successfully seeded ${resources.length} educational resources!`);
  
  await pool.end();
  process.exit(0);
}

reseedEducationalResources().catch((err) => {
  console.error('Error reseeding:', err);
  process.exit(1);
});
