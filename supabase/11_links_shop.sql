-- Part 11: more partner link kinds (airport transfers, parking, insurance, eSIM, visa, forex, travel gear), images, and honest starter links. Additive, re-runnable.
alter table tv_partner_links drop constraint if exists tv_partner_links_kind_check;
alter table tv_partner_links add constraint tv_partner_links_kind_check check (kind in ('stay','flight','bus','train','experience','car','transfer','parking','insurance','esim','visa','forex','gear'));
alter table tv_partner_links add column if not exists image_path text;
alter table tv_partner_links add column if not exists destination text;
alter table tv_partner_links add column if not exists cta text;
-- Starter links: official or plain search pages with NO affiliate tag (is_affiliate false). Replace them with your own affiliate links in Admin > Links.
insert into tv_partner_links (kind, label, note, url_template, is_affiliate, active, sort, cta)
select * from (values
 ('stay','Google Hotels: compare stays','Compare hotels and stays on Google Hotels. Booking happens on the property or partner site.','https://www.google.com/travel/hotels/{q}',false,true,1,'Compare'),
 ('flight','Google Flights: compare airfares','Compare airfares across airlines. Booking happens on the airline or agent site.','https://www.google.com/travel/flights',false,true,1,'Compare'),
 ('bus','redBus','Book intercity buses on redBus. Kivora does not sell bus tickets.','https://www.redbus.in',false,true,1,'Open'),
 ('bus','AbhiBus','Book intercity buses on AbhiBus. Kivora does not sell bus tickets.','https://www.abhibus.com',false,true,2,'Open'),
 ('visa','India e-Visa (official)','The official Government of India e-Visa portal for foreign visitors.','https://indianvisaonline.gov.in/evisa/',false,true,1,'Open'),
 ('gear','Cabin luggage on Amazon.in','Search cabin-size luggage. Replace with your own Amazon Associates link in Admin > Links.','https://www.amazon.in/s?k=cabin+luggage+trolley',false,true,1,'See on Amazon'),
 ('gear','Packing cubes on Amazon.in','Search packing cubes. Replace with your own Amazon Associates link in Admin > Links.','https://www.amazon.in/s?k=packing+cubes',false,true,2,'See on Amazon'),
 ('gear','Universal travel adapters on Amazon.in','Search universal adapters for international trips. Replace with your own Amazon Associates link in Admin > Links.','https://www.amazon.in/s?k=universal+travel+adapter',false,true,3,'See on Amazon'),
 ('gear','Power banks on Amazon.in','Search power banks that are airline-friendly. Replace with your own Amazon Associates link in Admin > Links.','https://www.amazon.in/s?k=power+bank+20000mah',false,true,4,'See on Amazon'),
 ('gear','Neck pillows on Amazon.in','Search travel neck pillows. Replace with your own Amazon Associates link in Admin > Links.','https://www.amazon.in/s?k=travel+neck+pillow',false,true,5,'See on Amazon'),
 ('gear','Travel organisers on Amazon.in','Search passport and document organisers. Replace with your own Amazon Associates link in Admin > Links.','https://www.amazon.in/s?k=travel+document+organizer',false,true,6,'See on Amazon')
) as v(kind,label,note,url_template,is_affiliate,active,sort,cta)
where not exists (select 1 from tv_partner_links l where l.url_template = v.url_template);
grant all on tv_partner_links to service_role;
notify pgrst, 'reload schema';
