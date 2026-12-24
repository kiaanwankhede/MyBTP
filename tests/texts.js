// Texts and tables with questions, tasks and what the answer of the practice model must contain.
// Each question is asked twice: in one message with the text, and as the second message of a chat.
// The answer is searched up to the sentence that quotes the text ("The text says: …").
module.exports = [
  // Short texts: an office, mails, a project, rules, a trip, a robot
  { text: 'Our office in Pune opens at 9 and closes at 6. The canteen is on the second floor. Visitors sign in at the reception on the ground floor. Parking costs 50 rupees per day.',
    ask: [['Where is the canteen?', /On the second floor/], ['When does the office open?', /At 9/], ['When does the office close?', /At 6/], ['How much does parking cost?', /50 rupees per day/], ['Where do visitors sign in?', /at the reception/i], ['What time does the office open?', /At 9/], ['How long is the office open?', /9 hours/], ['In which city is the office?', /In Pune/], ['Who is the CEO?', /does not say|not know|no reliable facts/]] },
  { text: 'Dear team, my order 45678 from 3 December has not arrived. I need the printer before 28 December, because our office opens on 2 January. Please send it by express. Regards, Mira Holt',
    ask: [['When does the customer need the printer?', /Before 28 December/], ['Why does the customer need the printer before 28 December?', /our office opens on 2 January/], ['Who wrote the mail?', /Mira Holt/], ['What is the order number?', /45678/], ['Is the customer happy?', /No/], ['What does the customer want?', /printer|express/], ['When does the office open?', /On 2 January/], ['Has the order arrived?', /No/], ['When was the order placed?', /3 December/]] },
  { text: 'The project starts on 1 March 2027 and ends on 30 June 2027. The team has 6 people. The budget is 120,000 euros. Nina is the project lead. Omar writes the documentation. The kick-off meeting takes place in Hamburg.',
    ask: [['How long is the project?', /4 months/], ['When does the project start?', /On 1 March 2027/], ['When does the project end?', /On 30 June 2027/], ['How many people are in the team?', /6 people/], ['What is the budget?', /120,000 euros/], ['What is the budget per person?', /20,000 euros per person/], ['Who leads the project?', /Nina/], ['Who writes the documentation?', /Omar/], ['Where does the kick-off meeting take place?', /In Hamburg/], ['Who is the project lead?', /Nina/], ['How big is the team?', /6 people/], ['What does Omar write?', /documentation/i], ['Is Omar the project lead?', /No/]] },
  { text: 'Employees get 30 days of leave per year. Requests are made in the portal at least two weeks before the leave starts. The manager approves the request. Unused days can be carried over until 31 March. Sick leave needs a certificate after three days.',
    ask: [['How many days of leave do employees get?', /30 days/], ['Who approves the request?', /The manager/], ['Until when can unused days be carried over?', /Until 31 March/], ['When do I need a certificate?', /After three days/], ['Where are requests made?', /In the portal/], ['Can unused days be carried over?', /Yes/], ['How long before the leave must I make the request?', /two weeks/]] },
  { text: 'On Monday Lara flies from Hamburg to Vienna. The flight takes 90 minutes and costs 240 euros. She stays at the Hotel Donau for three nights. On Wednesday she meets the customer Blue Kite at 14:30. She returns on Thursday evening by train.',
    ask: [['Where does Lara fly?', /To Vienna/], ['How long does the flight take?', /90 minutes/], ['How much does the flight cost?', /240 euros/], ['Where does she stay?', /Hotel Donau/], ['When does she meet the customer?', /On Wednesday/], ['Who does she meet?', /Blue Kite/], ['When does she return?', /On Thursday evening/], ['How many nights does she stay?', /three nights/i], ['What time is the meeting with the customer?', /14:30/], ['Does she return by plane?', /No|does not say/]] },
  { text: 'The house was built in 1998. It is 12 metres high and has 4 bedrooms. It belongs to the Weber family. The rent is 1,850 euros per month. The nearest school is 800 m away.',
    ask: [['When was the house built?', /In 1998/], ['How high is the house?', /12 metres/], ['How many bedrooms does it have?', /4 bedrooms/], ['Who does the house belong to?', /Weber family/], ['What is the rent?', /1,850 euros per month/], ['How far is the nearest school?', /800 m/]] },
  { text: 'The robot weighs 85 kg and carries up to 40 kg. Its battery lasts 8 hours. It is cleaned every Friday by the night shift. The robot must not enter the cold store, because its sensors fail below zero degrees.',
    ask: [['How much does the robot weigh?', /85 kg/], ['How long does the battery last?', /8 hours/], ['How often is the robot cleaned?', /Every Friday/], ['Who cleans the robot?', /The night shift/], ['May the robot enter the cold store?', /No/], ['Why must the robot not enter the cold store?', /sensors fail/], ['Can the robot carry 50 kg?', /No/], ['Can it carry 30 kg?', /Yes/]] },
  { text: 'Tom lost his keys on Tuesday. He searched the kitchen, but he did not find them. His sister Eva found them in the garden the next day. Tom was so happy that he bought her flowers.',
    ask: [['Who found the keys?', /Eva/], ['Where were the keys?', /In the garden/], ['When did Tom lose his keys?', /On Tuesday/], ['What did Tom buy?', /flowers/i], ['Did Tom find the keys?', /No/], ['Why did Tom buy flowers?', /happy|does not/]] },
  { text: `Contract number: V-2041
Supplier: Hansa Paper GmbH
Start date: 1 April 2027
Notice period: 3 months
Price: 4,200 EUR per month
Contact: Jonas Weber`,
    ask: [['What is the notice period?', /3 months/], ['Who is the contact?', /Jonas Weber/], ['When does the contract start?', /1 April 2027/], ['What is the contract number?', /V-2041/], ['How much is the price?', /4,200 EUR/], ['Who is the supplier?', /Hansa Paper/]] },
  // Tables, a news item, products, minutes of a meeting
  { text: `City,Orders,Revenue
Hamburg,120,45000
Pune,310,82000
Vienna,75,23500
Berlin,98,31000`,
    ask: [['Which city has the highest revenue?', /Pune/], ['What is the total revenue?', /181,500/], ['How many orders does Vienna have?', /75/], ['What is the average number of orders?', /150.75/], ['Which city has the fewest orders?', /Vienna/], ['Which cities have more than 100 orders?', /Hamburg[\s\S]*Pune/], ['What is the revenue of Berlin?', /31,000/], ['How many cities are in the table?', /4/]] },
  { text: `| Name | Department | Salary | Start |
|---|---|---|---|
| Lara Brandt | Sales | 4200 | 2021-03-01 |
| Omar Haddad | IT | 5100 | 2019-07-15 |
| Nina Weber | IT | 4800 | 2023-01-09 |
| Jonas Berg | HR | 3900 | 2022-11-01 |`,
    ask: [['Who earns the most?', /Omar Haddad/], ['What is the average salary?', /4,500/], ['Who works in IT?', /Omar Haddad[\s\S]*Nina Weber/], ['How many people work in IT?', /2/], ['What is the salary of Lara Brandt?', /4,200/], ['When did Nina Weber start?', /2023-01-09/], ['What is the total salary in IT?', /9,900/], ['Which department does Jonas Berg work in?', /HR/]] },
  { text: `Ticket;Status;Priority;Hours
Printer;open;low;2
VPN;open;high;5
Laptop;closed;medium;3
Password;closed;low;1`,
    ask: [['How many tickets are open?', /2/], ['Which tickets are open?', /Printer[\s\S]*VPN/], ['How many hours were spent in total?', /11/], ['Which ticket has the highest priority?', /VPN/], ['What is the status of Laptop?', /closed/]] },
  { text: `Hi Omar,

the deployment of the leave app failed last night. The log shows a wrong password for the database. Could you please reset the password and start the deployment again before noon? The HR team wants to test at 2 pm.

Thanks,
Priya`,
    ask: [['Why did the deployment fail?', /wrong password/], ['Who wrote the mail?', /Priya/], ['What should Omar do?', /reset the password/i], ['When does the HR team want to test?', /At 2 pm/], ['When must the deployment be started?', /Before noon/], ['When did the deployment fail?', /Last night/], ['Who wants to test?', /HR team/], ['What does the log show?', /wrong password/i]] },
  { text: 'SAP opened a new office in Walldorf on 5 May 2025. The building cost 40 million euros and has room for 900 employees. The mayor cut the ribbon. In the first year, 350 people will move in. The canteen serves only vegetarian food. A bus connects the office with the railway station every 15 minutes.',
    ask: [['When did SAP open the office?', /On 5 May 2025/], ['How much did the building cost?', /40 million euros/], ['How many employees fit in the building?', /900/], ['How often does the bus run?', /Every 15 minutes/], ['Who cut the ribbon?', /The mayor/], ['Where is the new office?', /In Walldorf/], ['How many people will move in in the first year?', /350 people/], ['Does the canteen serve meat?', /does not|No/], ['What does the canteen serve?', /vegetarian food/i]] },
  { text: 'Travel policy: Trips under 500 km are made by train. Flights must be booked at least 14 days in advance. The daily allowance is 28 euros. Taxi rides are only paid between 10 pm and 6 am. Receipts are uploaded in the travel app within 30 days. The first class is not allowed.',
    ask: [['What is the daily allowance?', /28 euros/], ['Can I travel first class?', /No/], ['How early must flights be booked?', /14 days/], ['When are taxi rides paid?', /Between 10 pm and 6 am/], ['Where are receipts uploaded?', /In the travel app/], ['By when must receipts be uploaded?', /Within 30 days/], ['May I fly for a trip of 300 km?', /No|does not/], ['Is the first class allowed?', /No/]] },
  { text: 'The Kite X2 headset costs 129 euros, the Kite X1 89 euros. Both have a microphone. The X2 battery lasts 30 hours, the X1 battery 18 hours. The X2 is available in black and white. The X1 is only available in black. Delivery takes 2 to 4 days.',
    ask: [['How much does the X2 cost?', /129 euros/], ['How much does the X1 cost?', /89 euros/], ['Which headset is cheaper?', /X1/], ['How long does the X1 battery last?', /18 hours/], ['How long does the X2 battery last?', /30 hours/], ['Is the X1 available in white?', /No/], ['How long does the delivery take?', /2 to 4 days/], ['What is the price difference?', /40 euros/], ['Do both have a microphone?', /Yes/]] },
  { text: 'Minutes: Nina presented the new dashboard. The team decided to go live on 15 February. Omar will prepare the training until 31 January. Lara asked for a German version. The budget was not discussed. Next meeting: Thursday, 10:00, room 4.',
    ask: [['When is the next meeting?', /Thursday, 10:00/], ['Where is the next meeting?', /room 4/i], ['Who prepares the training?', /Omar/], ['Who presented the dashboard?', /Nina/], ['When does the team go live?', /On 15 February/], ['What did Lara ask for?', /German version/], ['Was the budget discussed?', /No/], ['Until when does Omar prepare the training?', /Until 31 January/], ['What did the team decide?', /go live/]] },
  // Tables that are sorted, filtered, changed and turned into other formats
  { text: `City,Orders,Revenue
Hamburg,120,45000
Pune,310,82000
Vienna,75,23500
Berlin,98,31000`,
    ask: [['Sort by orders', /Sorted by \*\*orders\*\*, highest first:[\s\S]*Pune[\s\S]*Hamburg[\s\S]*Berlin[\s\S]*Vienna/], ['Sort the table by city', /Sorted by \*\*city\*\*, A to Z:[\s\S]*Berlin[\s\S]*Hamburg[\s\S]*Pune[\s\S]*Vienna/], ['Sort by revenue ascending and add a total row', /Sorted by \*\*revenue\*\*, lowest first; with a total row:[\s\S]*Vienna[\s\S]*Pune[\s\S]*\*\*Total\*\* \| \*\*603\*\* \| \*\*181500\*\*/], ['Only the cities with more than 100 orders', /2 of 4 rows with \*\*orders\*\* above 100:[\s\S]*Hamburg[\s\S]*Pune/], ['Remove Vienna', /Without (?:Vienna|the rows with \*\*city\*\* = Vienna):[\s\S]*Hamburg[\s\S]*Pune[\s\S]*Berlin/], ['Show the table without Berlin and Vienna', /Without (?:Vienna and Berlin|Berlin and Vienna):/], ['Add the share of each city in percent', /Share of (?:revenue|orders)|Which column shall I take/], ['Add a column with the share of revenue', /Share of revenue[\s\S]*24\.8 %[\s\S]*45\.2 %/], ['Rename Orders to Count', /The column \*\*Orders\*\* is now called \*\*Count\*\*[\s\S]*\| City \| Count \| Revenue \|/], ['As a bullet list', /- \*\*Hamburg:\*\* 120 orders, revenue 45,000/], ['Write it in full sentences', /Hamburg has 120 orders and a revenue of 45,000\./], ['As CSV with semicolons', /City;Orders;Revenue\nHamburg;120;45000/], ['As a markdown table', /```markdown\n\| City \| Orders \| Revenue \|/], ['Draw a pie chart of the orders', /plt\.pie\(orders, labels=cities/], ['Which chart fits this table?', /\*\*bar chart\*\*/], ['Add a row: Munich, 50, 12000', /With the new row:[\s\S]*\| Munich \| 50 \| 12000 \|/], ['Change the revenue of Berlin to 33000', /revenue\*\* of Berlin changed from 31000 to 33000/i], ['Show the 3 cities with the lowest revenue', /The 3 cities with the lowest \*\*revenue\*\*:[\s\S]*Vienna[\s\S]*Berlin[\s\S]*Hamburg/], ['Only the columns city and revenue', /\| City \| Revenue \|\n/]] },
  { text: `| Product | Category | Price | Stock |
|---|---|---|---|
| Drill | Tools | 89.90 | 12 |
| Hammer | Tools | 14.50 | 0 |
| Desk lamp | Light | 39.00 | 31 |
| Bulb | Light | 4.95 | 200 |`,
    ask: [['Which products are in the category Light?', /Desk lamp[\s\S]*Bulb/], ['Show the average price per category', /average \*\*price\*\* per \*\*category\*\*:[\s\S]*Tools \| 52\.20[\s\S]*Light \| 21\.98/i], ['Add a column with the stock value', /Stock value[\s\S]*1078\.80[\s\S]*0\.00[\s\S]*1209\.00[\s\S]*990\.00/], ['Add a total row', /\*\*Total\*\* \|  \|  \| \*\*243\*\*[\s\S]*I left \*\*price\*\* empty/], ['Add a column with 19 % VAT', /Price with 19 % VAT[\s\S]*106\.98/], ['Only products cheaper than 40 euros that are in stock', /2 of 4 rows[\s\S]*Desk lamp[\s\S]*Bulb/], ['Which products are out of stock?', /Hammer/], ['Analyze the table', /\*\*Price:\*\* between 4\.95 and 89\.90[\s\S]*Hammer is out of stock[\s\S]*\*\*Category:\*\* Tools \(2\), Light \(2\)/], ['Show the two most expensive products', /Drill[\s\S]*Desk lamp/], ['Convert the table to a CDS entity', /entity Products : cuid \{[\s\S]*price\s+: Decimal\(15, 2\);[\s\S]*Products\.csv/], ['As an ABAP internal table', /price\s+TYPE decfloat34[\s\S]*product = `Drill`[\s\S]*price = '89\.90'/]] },
  { text: `Name;Department;Salary;Start date
Anna;IT;52.000,00;2021-03-01
Ben;Sales;48.500,00;2019-07-15
Carla;IT;61.000,00;2017-01-02
Dev;HR;45.250,00;2023-11-20`,
    ask: [['Sort by salary', /Carla[\s\S]*Anna[\s\S]*Ben[\s\S]*Dev/], ['Who started after 2020?', /Anna[\s\S]*Dev/], ['Average salary per department', /IT \| 56\.500,00[\s\S]*Sales \| 48\.500,00/], ['Sort by start date, newest first', /newest first:[\s\S]*Dev[\s\S]*Anna[\s\S]*Ben[\s\S]*Carla/], ['How many people work in IT?', /\*\*2\*\*/], ['Add a column with a raise of 3 %', /Salary plus 3 %[\s\S]*53\.560,00/]] },
  { text: `Month	Visitors	Sales
Jan	1200	300
Feb	1500	420
Mar	900	210
Apr	2100	650`,
    ask: [['What trend do you see?', /From Jan to Apr: \+75 %/], ['Draw a line chart of the visitors', /plt\.plot\(months, visitors, marker="o"\)/], ['Add a column with the change compared with the previous month for visitors', /Change of visitors[\s\S]*\+25\.0 %[\s\S]*-40\.0 %[\s\S]*\+133\.3 %/], ['Add a column with sales per visitor', /Sales per visitor[\s\S]*0\.25[\s\S]*0\.28/], ['Add a running total of sales', /Running total of sales[\s\S]*300[\s\S]*720[\s\S]*930[\s\S]*1580/]] },
  { text: `Name, Role, City
Lara, Developer, Vienna
Omar, Tester, Pune
Priya, Developer, Pune
Jonas, Manager, Hamburg`,
    ask: [['Only the developers', /Lara[\s\S]*Priya/], ['How many people per city?', /Vienna \| 1[\s\S]*Pune \| 2[\s\S]*Hamburg \| 1/], ['Sort alphabetically', /Jonas[\s\S]*Lara[\s\S]*Omar[\s\S]*Priya/], ['Summarize the table', /\*\*Role:\*\* Developer \(2\)/], ['Remove the column City', /\| Name \| Role \|\n/]] },
  { text: `Ticket | Status | Priority | Hours
T-1 | open | high | 3
T-2 | closed | low | 1.5
T-3 | open | low | 2
T-4 | open | high | 8`,
    ask: [['Only open tickets with high priority', /2 of 4 rows[\s\S]*T-1[\s\S]*T-4/], ['Total hours per status', /open \| 13(?:\.0)?[\s\S]*closed \| 1\.5/], ['Number of tickets per priority', /high \| 2[\s\S]*low \| 2/], ['Sort by priority and then by hours', /Sorted by \*\*priority\*\*, A to Z, then by \*\*hours\*\*/], ['Round the hours to whole numbers', /T-2 \| closed \| low \| 2 \|/]] },
  // Tasks on a text: explain it, check it, turn it into something else
  { text: 'Employees can work from home on two days per week. The days must be agreed with the manager. Home office from another country is not allowed. The company pays 20 euros per month for the internet connection. Requests are sent through the HR portal at least one week in advance.',
    ask: [['Explain this text', /\*\*What is allowed\*\*\n- Employees can work from home[\s\S]*\*\*What is not allowed\*\*\n- Home office from another country/], ['What does this mean?', /\*\*What has to be done\*\*/], ['Turn this into a checklist', /- \[ \] The days are agreed with the manager\n- \[ \] No home office from another country/], ['Write an FAQ from this text', /\*\*With whom must the days be agreed\?\*\*\nThe days must be agreed with the manager\./], ['Write 3 questions about this text', /^1\. On how many days per week can employees work from home\?\n2\. .+\n3\. .+\n\n\*\*Answers\*\*\n1\. On two days per week\n2\. The manager\n3\. No$/], ['Make a quiz from this text', /\*\*Answers:\*\* 1c, 2a, 3c, 4b, 5b/], ['Create flashcards from this text', /\| Front \| Back \|[\s\S]*20 euros per month/], ['Put this text into a table', /\| The company \| pays 20 euros per month/], ['What is missing in this text?', /\*\*From when\*\* do the rules hold/], ['Give me feedback on this text', /\*\*What works\*\*[\s\S]*Name who does it/], ['Rate this text', /of 10\*\*\n\n\| Criterion/], ['What type of text is this?', /a set of rules \(a policy\)/], ['Is this text formal or informal?', /^\*\*Neutral to formal\.\*\* The signs:/], ['Who is the audience of this text?', /^\*\*Employees\.\*\*/], ['What is the purpose of this text?', /It sets rules/], ['How long does it take to read this text?', /About \*\*15 seconds\*\*\. The text has 50 words/], ['Add headings to this text', /## What is allowed\n\nEmployees can/], ['Highlight the important parts of this text', /\*\*20 euros per month\*\*/], ['Turn this text into slides', /\*\*Slide 2: What is allowed\*\*/], ['What is this text about?', /^\*\*Employees can work from home on two days per week\.\*\* That is the main point/], ['Number the sentences of this text', /5\. Requests are sent/], ['Explain this text like I am five', /People who work in the company/]] },
  { text: `Dear Mr. Berg,

thank you for your order 4711. Unfortunately the desk lamps are out of stock until 15 March. We can send you the other items this week and the lamps later. Please tell us by Friday if that is fine for you.

Best regards,
Priya Nair
Customer Service`,
    ask: [['Explain this mail', /This is a mail from \*\*Priya Nair\*\* \(Customer Service\) to \*\*Mr\. Berg\*\*[\s\S]*\*\*What the reader should do\*\*\n- Tell them by Friday/], ['What does this mail mean?', /The desk lamps are out of stock until 15 March/], ['What do I have to do?', /by Friday/], ['Is this urgent?', /^\*\*Yes/], ['List all deadlines in this mail', /\*\*Until 15 March:\*\*[\s\S]*\*\*By Friday:\*\*/], ['Extract the key information from this mail', /\*\*From:\*\* Priya Nair, Customer Service\n- \*\*To:\*\* Mr\. Berg/], ['Put this mail into a table', /\| From \| Priya Nair, Customer Service \|/], ['What is missing in this mail?', /\*\*Why\*\* did it happen/], ['What is the purpose of this mail?', /The writer wants something from the reader/], ['Summarize this mail', /\*\*Priya Nair\*\* \(Customer Service\) writes to \*\*Mr\. Berg\*\*:\n\n- The desk lamps are out of stock until 15 March/], ['Summarize this mail in one sentence', /^The desk lamps are out of stock until 15 March, and you should tell them by Friday/], ['Write a reply to this mail', /^Dear Priya Nair,\n\nThank you for your mail about my order 4711\. That is fine for me\./], ['Rate this mail', /of 10\*\*/]] },
  { text: 'Hi team, I am on leave from 3 to 14 August. Nina takes over my tickets, and Omar answers questions about the billing project. In urgent cases you can call me at +49 170 1234567. Best regards, Lara',
    ask: [['Summarize this mail', /\*\*Lara\*\* writes to the whole team:\n\n- Lara is on leave from 3 to 14 August/], ['Do I have to answer this mail?', /^\*\*No\.\*\* The mail only informs/], ['Turn this mail into a checklist', /Nina|Lara/], ['Until when is Lara away?', /Until 14 August/], ['How long is Lara away?', /12 days/], ['Is Lara away in May?', /^\*\*No/], ['Is Lara away in August?', /^\*\*Yes/], ['Who helps me with billing?', /Omar/]] },
  { text: 'Heat the oil in a pan. Add the onions and fry them for five minutes. Add the rice and two cups of water. Cook everything for 20 minutes and stir from time to time. Serve it with fresh coriander.',
    ask: [['Explain this recipe', /This is a recipe with 5 steps:\n\n1\. Heat the oil/], ['Turn this recipe into a checklist', /- \[ \] Heat the oil in a pan/], ['Make a quiz from this recipe', /\*\*2\. How long do I fry the onions\?\*\*/], ['Put this recipe into a table', /\| 1 \| Heat the oil in a pan \|/], ['What is this recipe about?', /recipe with 5 steps/]] },
  { text: `Hi everybody,

you are invited to our summer party on Friday, 12 June at 5 pm in the garden of the office. There will be food, music and a small quiz. Please tell Lara by 5 June if you are coming and if you are a vegetarian.

Best,
Omar`,
    ask: [['Write a reply to this mail', /Thank you for the invitation to the summer party\. I am happy to come on Friday, 12 June/], ['Write an FAQ from this mail', /\*\*When is the summer party\?\*\*[\s\S]*\*\*Where is the summer party\?\*\*/], ['Until when do I have to answer?', /5 June/], ['Write a reminder for this event', /Reminder: Summer party/], ['What type of text is this?', /an invitation/]] },
  { text: `- Budget approved: 40,000 euros
- Anna writes the test plan until Friday
- Ben orders two laptops
- Next meeting: 14 May, 10:00, room 204`,
    ask: [['Put these notes into a table', /\| Anna \| writes the test plan until Friday \|/], ['Who does what?', /\*\*Anna:\*\* write the test plan until Friday\n- \*\*Ben:\*\* order two laptops/], ['Write a mail with these notes', /Here is a short update/], ['Write an invitation with these notes', /\*\*When:\*\* 14 May, 10:00\n- \*\*Where:\*\* Room 204/]] },
  // Questions about the subject of a sentence
  { text: 'The project starts on 1 March 2027 and ends on 30 June 2027. The team has 6 people. The budget is 120,000 euros. Nina is the project lead. We build an SAP Fiori app on SAP BTP, and the data comes from SAP S/4HANA.',
    ask: [['Where does the data come from?', /SAP S\/4HANA/], ['Where is the app built?', /SAP BTP/], ['What do they build?', /SAP Fiori app/], ['How large is the team?', /6 people/], ['When does the project end?', /30 June 2027/]] },
  { text: 'SAP AI Core runs AI models as deployments. A deployment costs money every hour. Resource groups separate the teams. The orchestration service offers grounding, templating and content filtering. Our admin is Jonas Weber.',
    ask: [['What costs money?', /^\*\*A deployment\.\*\*/], ['What separates the teams?', /^\*\*Resource groups\.\*\*/], ['What runs AI models?', /^\*\*SAP AI Core\.\*\*/], ['What offers grounding?', /^\*\*The orchestration service\.\*\*/], ['Who is the admin?', /Jonas Weber/]] },
  { text: 'The printer on the second floor prints badges. The scanner sends every invoice to the finance team. A robot cleans the hall every night. The old server stores the backups. Room 5 has a projector.',
    ask: [['What prints badges?', /^\*\*The printer/], ['What cleans the hall?', /^\*\*A robot\.\*\*/], ['What stores the backups?', /^\*\*The old server\.\*\*/], ['Which room has a projector?', /^\*\*Room 5\.\*\*/], ['Who gets the invoices?', /finance team/], ['Where do the invoices go?', /finance team/], ['What does the robot do?', /cleans the hall/], ['When does the robot clean?', /[Ee]very night/], ['Where is the printer?', /^\*\*On the second floor\.\*\*/], ['What is in room 5?', /^\*\*A projector\.\*\*/], ['What sends the invoices?', /^\*\*The scanner\.\*\*/]] },
  // Questions that the text does not answer, next to some that it does
  { text: 'Laptops are replaced every 4 years. The service desk in room 12 repairs broken devices. Private use of a laptop is allowed.',
    ask: [['How often are phones replaced?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['How much does a laptop cost?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['Who leads the service desk?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['When does the service desk open?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['Is a second monitor allowed?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['Why are laptops replaced?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['How often are laptops replaced?', /4 years/], ['Who repairs broken devices?', /service desk/]] },
  { text: `Hi Omar,

the deployment of the leave app failed last night. The log shows a wrong password for the database. Could you please reset the password and start the deployment again before noon?

Thanks,
Priya`,
    ask: [['Who installed the database?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['What is the password?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['How long did the deployment take?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['Which version failed?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['Where does Omar work?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i]] },
  { text: 'The team trip goes to Prague on 14 May. The bus leaves at 7:30 from the car park. The hotel costs 89 euros per night. Lunch is included.',
    ask: [['How many people take part?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['When do we come back?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['What does the bus cost?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['Is dinner included?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['Who organizes the trip?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['What is the name of the hotel?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['How long is the ride?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['What does the hotel cost?', /89 euros/], ['Is lunch included?', /^\*\*Yes/], ['When does the bus leave?', /7:30/]] },
  { text: 'The kettle boils water in two minutes and looks nice. The lid is hard to open. I paid 35 euros for it.',
    ask: [['What colour is the kettle?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['How long is the warranty?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['Where did the customer buy it?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['How much water fits into it?', /does not say|does not give|does not show|names no|no reason|not mention|do(?:es)? not (?:tell|name)/i], ['What did the customer pay?', /35 euros/], ['How long does it take to boil water?', /[Tt]wo minutes/]] },
];
