PRAGMA foreign_keys = ON;
CREATE TABLE business (
  id INTEGER PRIMARY KEY CHECK(id=1),
  name TEXT NOT NULL, address TEXT NOT NULL, phone TEXT NOT NULL, whatsapp TEXT NOT NULL,
  email TEXT NOT NULL, intro TEXT NOT NULL,
  opening_minute INTEGER NOT NULL CHECK(opening_minute BETWEEN 0 AND 1439),
  closing_minute INTEGER NOT NULL CHECK(closing_minute BETWEEN opening_minute+1 AND 1440),
  capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 3),
  instagram TEXT NOT NULL, facebook TEXT NOT NULL, tiktok TEXT NOT NULL,
  bridal_policy TEXT NOT NULL DEFAULT ''
) STRICT;
INSERT INTO business VALUES (1,'Trendy U Salon','233/3, Dambulla Road, Kurunegala, Sri Lanka','+94724700677','+94718884647','micheltrendyu@gmail.com','Hair, beauty and bridal dressing in Kurunegala since 2012.',480,1140,3,'https://www.instagram.com/michaeltrendyu/','https://www.facebook.com/share/1EHMiVyX19/','https://www.tiktok.com/@trendy_u_salon','');

CREATE TABLE media (
  id TEXT PRIMARY KEY, storage_key TEXT NOT NULL UNIQUE, category TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '', alt TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0,
  rights_cleared INTEGER NOT NULL DEFAULT 0 CHECK(rights_cleared IN(0,1)),
  published INTEGER NOT NULL DEFAULT 0 CHECK(published IN(0,1) AND published<=rights_cleared),
  width INTEGER NOT NULL CHECK(width>0), height INTEGER NOT NULL CHECK(height>0),
  created_at INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TABLE services (
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, category TEXT NOT NULL,
  description TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>=0),
  from_price INTEGER NOT NULL CHECK(from_price IN(0,1)), sort_order INTEGER NOT NULL,
  published INTEGER NOT NULL DEFAULT 1 CHECK(published IN(0,1)),
  image_id TEXT REFERENCES media(id) ON DELETE SET NULL,
  seo_title TEXT NOT NULL DEFAULT '', seo_description TEXT NOT NULL DEFAULT ''
) STRICT;
INSERT INTO services(slug,name,category,description,price,from_price,sort_order) VALUES
('eyebrow-treatments','Eyebrow treatments','Beauty','Discuss your preferred brow shape with the salon before your appointment.',300,0,1),
('ladies-haircut','Ladies’ haircut','Hair','Choose your preferred length and shape with your stylist. Bring a reference photo if you have a particular cut in mind.',3000,0,2),
('hair-coloring','Hair coloring','Hair','Discuss your current colour, previous colour work and the shade you would like. The salon will confirm an estimate for your hair.',5000,1,3),
('hair-straightening','Hair straightening','Hair','Ask the team about straightening for your hair texture, previous treatments and preferred finish.',10000,1,4),
('hair-rebonding','Hair rebonding','Hair','Plan a rebonding consultation with the salon. Share your hair history so the stylist can discuss the options and final price.',20000,1,5),
('facial-treatments','Facial treatments','Beauty','Speak with the team about your preferences before selecting a facial treatment. Ask which products are used during your visit.',6000,1,6),
('cleanup','Cleanup','Beauty','Request a salon cleanup and discuss what is included with the team before your appointment.',4000,1,7),
('keratin-treatment','Keratin treatment','Hair','Discuss your hair texture, previous treatments and the finish you would like before choosing a keratin service.',15000,1,8),
('hair-perming','Hair perming','Hair','Bring a reference for the curl or wave you have in mind. The stylist can discuss the pattern and an estimate for your hair.',3000,1,9),
('normal-dressing','Normal dressing','Dressing','Arrange dressing for a celebration or other occasion. Let the salon know what you plan to wear and when you need to be ready.',5000,0,10),
('piercing','Piercing','Beauty','Contact the salon about the piercing you are considering. Confirm placement, jewellery, availability and the final price before your visit.',1000,1,11);
CREATE TABLE bridal_packages (
  id TEXT PRIMARY KEY,name TEXT NOT NULL, description TEXT NOT NULL,
  bride INTEGER NOT NULL CHECK(bride>=0),bridesmaid INTEGER NOT NULL CHECK(bridesmaid>=0),
  flower_girl INTEGER NOT NULL CHECK(flower_girl>=0),sort_order INTEGER NOT NULL
) STRICT;
INSERT INTO bridal_packages VALUES
 ('standard','Standard bridal','Jewelry and fresh bouquet included.',120000,20000,5000,1),
 ('dress','Bridal dress','Dress, jewelry and fresh bouquet included.',150000,25000,10000,2),
 ('first-fit','First fit-on','Ask the salon to confirm the dress and accessories for your wedding.',200000,35000,20000,3);
CREATE TABLE bridal_extras(id TEXT PRIMARY KEY,name TEXT NOT NULL,price INTEGER NOT NULL CHECK(price>=0),published INTEGER NOT NULL DEFAULT 1 CHECK(published IN(0,1))) STRICT;
INSERT INTO bridal_extras(id,name,price) VALUES('going-away','Going-away dressing',30000),('homecoming','Homecoming',70000);
CREATE TABLE audit(id INTEGER PRIMARY KEY,action TEXT NOT NULL,entity TEXT NOT NULL,created_at INTEGER NOT NULL DEFAULT(unixepoch())) STRICT;
