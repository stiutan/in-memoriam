export function withPhotoTimestamp(photo) {
  const timestamp = Date.parse(photo.date);
  return {
    ...photo,
    timestamp: Number.isFinite(timestamp) ? timestamp : Infinity, // explicitly unknown dates will get photos stuck at step 0
  };
}

export const images = [
  {
    id: "f49e06b4-7e0f-4164-a00f-9a62e6eb0054",
    src: "assets/photos/20190401-1.jpg",
    date: "2019-04-13",
    width: 1440,
    height: 965,
    caption: "Coashmelly w some old frands.",
    location: "Palm Springs, CA",
  },
  {
    id: "28b71fcf-bbf7-49ff-9154-c54149f9024e",
    src: "assets/photos/a9452a24-4624-4799-b2d8-d878a4e44bd2-28b71fcf.jpg",
    caption:
      "Graduation day! Sandwiched between the two people that got me to where I was (and am).",
    location: "University of Southern California, LA",
    date: "2019-05-10",
    width: 1440,
    height: 960,
  },
  {
    id: "76212b63-9fdc-4a27-8bfc-33fd4a425aac",
    src: "assets/photos/20190201-4.jpg",
    date: "2020-02-14",
    width: 1440,
    height: 954,
    caption: "Our first trip as a couple.",
    location: "East Village, NY",
  },
  {
    id: "82603de2-177b-4db9-8a16-95d155dc508f",
    src: "assets/photos/20190201-1.jpg",
    date: "2020-02-18",
    width: 1440,
    height: 954,
    caption: "First time at the Comedy Cellar!",
    location: "Comedy Cellar, NY",
  },
  {
    id: "ad2d197d-9947-466a-bd11-265874bd6305",
    src: "assets/photos/20190201-3.jpg",
    date: "2020-02-20",
    width: 1440,
    height: 954,
    caption: "Subway performance tryouts.",
    location: "New York, NY",
  },
  {
    id: "a89d21dd-a75f-46f1-bea7-ab967c4ba0eb",
    src: "assets/photos/20201005-1.jpg",
    date: "2020-02-22",
    width: 954,
    height: 1440,
    caption:
      "Found these two leashed up twins in Burberry jackets lol. That's NY for ya.",
    location: "Upper East Side, NY",
  },
  {
    id: "b5ca8e2a-58cd-4e88-9496-e0590dfb0ec8",
    src: "assets/photos/20201005-3.jpg",
    date: "2020-04-25",
    width: 1440,
    height: 955,
    caption: "Bing chilling. Needed a break from being cooped up at home.",
    location: "Half Moon Bay, CA",
  },
  {
    id: "5a5bbc49-90f3-496b-bb73-1b9e08ce8f83",
    src: "assets/photos/20201005-4.jpg",
    date: "2020-04-25",
    width: 963,
    height: 1440,
    caption: "Masked up for the spoopy virus.",
    location: "Half Moon Bay, CA",
  },
  {
    id: "4c0cc189-14ee-40e3-a405-5e14f66efe44",
    src: "assets/photos/20201005-2.jpg",
    caption:
      "Banana bread - one of many random baked goods to pass time during the pandemic.",
    date: "2020-06-16",
    width: 1440,
    height: 955,
    location: "San Francisco, CA",
  },
  {
    id: "92b49795-9ce0-4957-b205-4706f3416ab8",
    src: "assets/photos/20210902-7.jpg",
    caption:
      "My first snowman ever! A lil ski trip with friends to Utah (the first of many).",
    date: "2021-02-05",
    width: 965,
    height: 1440,
    location: "Salt Lake City, UT",
  },
  {
    id: "1aaf7665-9963-464f-b97c-635a1d08f636",
    src: "assets/photos/20210902-9.jpg",
    caption: "A lil photo shoot on the side of the road.",
    date: "2021-02-14",
    width: 965,
    height: 1440,
    location: "Antelope Island State Park, UT",
  },
  {
    id: "3a7575c2-fbd6-495c-90a5-9f54e7c3fe57",
    src: "assets/photos/20210902-8.jpg",
    caption:
      "We saw some bisons around here. Spent the day visiting Bonneville Salt Flats and driving around aimlessly.",
    date: "2021-02-14",
    width: 1440,
    height: 965,
    location: "Antelope Island State Park, UT",
  },
  {
    id: "cb16cb8c-f965-4c28-8b7d-746a37543416",
    src: "assets/photos/20210902-3.jpg",
    caption:
      "A lil picnic beach reunion day to celebrate our good pal's birthday.",
    date: "2021-05-30",
    width: 1440,
    height: 965,
    location: "Some Random Beach, LA",
  },
  {
    id: "f4cdbb42-56ba-42eb-8abf-04894dee74e9",
    src: "assets/photos/20210902-4.jpg",
    caption: "Sunsets and friends. What more could I ask for.",
    date: "2021-05-30",
    width: 1440,
    height: 965,
    location: "Some Random Beach, LA",
  },
  {
    id: "d9bfcbc4-71ba-4b80-b6b7-b94053dda0b7",
    src: "assets/photos/20211221-3.jpg",
    caption:
      "Spent this day renovating a home. Which really meant painting whatever we could on the walls before we covered it in white.",
    location: "Twentynine Palms, CA",
    date: "2021-06-25",
    width: 1440,
    height: 966,
  },
  {
    id: "4fdb2786-99ff-4fb2-8ad7-e53d82bd3757",
    src: "assets/photos/20211221-9.jpg",
    caption:
      "Mattresses on the floor in the living room. Talks til past midnight. Watching the stars shoot past. A special day.",
    location: "Twentynine Palms, CA",
    date: "2021-06-27",
    width: 1440,
    height: 966,
  },
  {
    id: "a903cdb0-3c37-4c1f-aa9c-5fe26a632221",
    src: "assets/photos/20211221-8.jpg",
    caption: "Goobers on their Nintendo Switch grind.",
    location: "Twentynine Palms, CA",
    date: "2021-06-27",
    width: 966,
    height: 1440,
  },
  {
    id: "9e9b6cc8-eafb-4b70-bde6-884524502b12",
    src: "assets/photos/20210902-1.jpg",
    caption:
      "Cool lil junk yard art gallery in the middle of the desert w some frands.",
    date: "2021-07-03",
    width: 1440,
    height: 965,
    location: "Noah Purifoy Outdoor Desert Art Museum, JT",
  },
  {
    id: "38ff66aa-c056-498e-b801-ac91217ea5c6",
    src: "assets/photos/20210902-2.jpg",
    caption:
      "Frolicked around the sand dunes til sunset. Still hope to come back here with some ATVs.",
    date: "2021-07-03",
    width: 1440,
    height: 965,
    location: "Imperial Sand Dunes, CA",
  },
  {
    id: "935cbf4b-d444-4f68-8e13-4c2a2be63a55",
    src: "assets/photos/20210902-6.jpg",
    caption: "I hope for a life this chill when I retire.",
    date: "2021-07-25",
    width: 1440,
    height: 965,
    location: "Galveston, TX",
  },
  {
    id: "780f5b79-4008-4ff5-8e63-64ccead32d7d",
    src: "assets/photos/20211221-5.jpg",
    caption:
      "Found this lil red house so cute we stopped on the road just to take photos of it.",
    date: "2021-07-28",
    width: 1440,
    height: 966,
    location: "Galveston, TX",
  },
  {
    id: "558fd195-93a4-42e9-bd8d-acc99ee87e98",
    src: "assets/photos/20211221-1.jpg",
    caption: "Mini life vests and no owners in sight.",
    date: "2021-07-31",
    width: 1440,
    height: 966,
    location: "Austin, TX",
  },
  {
    id: "d732c862-8d31-4c6b-bb95-54296a933eaf",
    src: "assets/photos/20211221-2.jpg",
    caption:
      "Cutie best fran. Played around with friends in this dock for far too long.",
    date: "2021-07-31",
    width: 1440,
    height: 966,
    location: "Austin, TX",
  },
  {
    id: "3b22bf13-33d9-46e2-8f86-94bbe1a85cf8",
    src: "assets/photos/20210902-5.jpg",
    caption:
      "Rented a spot in TX with some friends for a month to work from home together. With a bit (a lot) of vacationing.",
    date: "2021-08-02",
    width: 1440,
    height: 965,
    location: "Austin, TX",
  },
  {
    id: "310199bf-f9f9-460b-ad31-3c476d3869f1",
    src: "assets/photos/20211221-6.jpg",
    caption:
      "Found myself a part of some try hard beach volleyball tournament with no experience. Ended nicely with some music around the bonfire though.",
    location: "Huntington State Beach, HB",
    date: "2021-08-22",
    width: 1440,
    height: 966,
  },
  {
    id: "701bdce3-2e24-4ad2-8155-df3f07d8a5be",
    src: "assets/photos/20211221-4.jpg",
    caption:
      "Spent another remote workcation in Washington this time. Surprised to find our Airbnb had their own apple orchard.",
    date: "2021-11-15",
    width: 1440,
    height: 966,
    location: "Leavenworth, WA",
  },
  {
    id: "211cf546-ea47-48ed-87bd-497da4dec8ab",
    src: "assets/photos/20211221-7.jpg",
    caption:
      "I don't remember where we hiked.. I do remember being really hungry this hike.",
    location: "Seattle, WA",
    date: "2021-11-20",
    width: 966,
    height: 1440,
  },
  {
    id: "fbaf5ee8-3775-4fa5-8920-271cc6c9f644",
    src: "assets/photos/20220705-1.jpg",
    caption:
      "Drove from Bilbao to San Sebastian and passed by this beach with my sister. Best duo trip with lots of great noms.",
    date: "2022-05-26",
    width: 1440,
    height: 954,
    location: "Playa de Laga, ES",
  },
  {
    id: "987086f2-64da-4caf-afeb-a1336cb0769c",
    src: "assets/photos/20220705-3.jpg",
    caption: "Chess in the park. And my finger.",
    location: "Geneva, CH",
    date: "2022-05-28",
    width: 1440,
    height: 954,
  },
  {
    id: "098d9b36-3cc9-4074-b90c-a355531d4b8e",
    src: "assets/photos/20220705-2.jpg",
    caption: "Cows, cows, COWS, cows. So many.",
    location: "Interlaken, CH",
    date: "2022-05-29",
    width: 1440,
    height: 954,
  },
  {
    id: "677a03d0-2684-4f7e-ba6c-866927a46e19",
    src: "assets/photos/20220705-4.jpg",
    caption: "Parks in Europe are beautiful.",
    location: "Stockholm, SE",
    date: "2022-06-04",
    width: 1440,
    height: 954,
  },
  {
    id: "f8a96b96-27b2-49af-a221-9e8df81a9a4c",
    src: "assets/photos/20220705-5.jpg",
    caption:
      "First time home in years. Relieved to have some time with PH friends.",
    location: "Quezon City, PH",
    date: "2022-06-17",
    width: 1440,
    height: 954,
  },
  {
    id: "dad0ab7e-1f06-4146-95b8-83f00e87b60a",
    src: "assets/photos/20240813-6.jpg",
    caption: "A lil staycation with the fam. PH beaches are unbeatable.",
    location: "Batangas, PH",
    date: "2022-07-02",
    width: 1440,
    height: 967,
  },
  {
    id: "48cc345f-a2b4-4ad0-88b4-61faf8a6fb76",
    src: "assets/photos/20240813-7.jpg",
    caption: "Cold hike w friends brrrrrr.",
    location: "Lone Pine, CA",
    date: "2022-11-26",
    width: 1440,
    height: 967,
  },
  {
    id: "a665acb4-b896-447e-94c9-80692ca4be8a",
    src: "assets/photos/20240813-10.jpg",
    caption:
      "Was in Chicago for 46 hours for a wedding. Ran to see the bean. Did not expect to find such a lovely park around it!",
    location: "Chicago, IL",
    date: "2023-06-03",
    width: 1440,
    height: 1017,
  },
  {
    id: "93734c9d-78f4-4636-8d97-1bde29756e32",
    src: "assets/photos/20240813-11.jpg",
    caption:
      "First time golfing. And by that, I mean, driving the golf cart around.",
    location: "San Francisco, CA",
    date: "2023-06-17",
    width: 1440,
    height: 1025,
  },
  {
    id: "e9462948-9acd-455c-8053-2ad7e2de3574",
    src: "assets/photos/20240813-12.jpg",
    caption:
      "My first baseball game ever! Baseball's not as boring as I thought. Pretty memorable game.",
    location: "Oracle Park, SF",
    date: "2023-06-19",
    width: 934,
    height: 1440,
  },
  {
    id: "f87d3174-2df3-40f5-861d-2072425842c8",
    src: "assets/photos/20240813-13.jpg",
    caption: "PH friends made it out to an international trip!",
    location: "Seoul, KR",
    date: "2023-06-28",
    width: 999,
    height: 1440,
  },
  {
    id: "96053976-4fad-4e61-bae6-a4a3e6edd3b9",
    src: "assets/photos/20240813-1.jpg",
    caption:
      "My favorite museum EVER. Certain pieces from this day have burned themselves into my memory.",
    location: "Louisiana Museum, DK",
    date: "2023-08-29",
    width: 1440,
    height: 967,
  },
  {
    id: "02096f7d-5e6f-4fd6-8506-242af0fecd16",
    src: "assets/photos/20240813-3.jpg",
    caption:
      "Winds were not good enough to get us close to the pyramids, unfortunately.",
    location: "Teotihuacan, MX",
    date: "2023-11-01",
    width: 1440,
    height: 967,
  },
  {
    id: "b2007e1a-1f20-4890-9834-87a912eb0586",
    src: "assets/photos/20240813-2.jpg",
    excluded: true,
    caption: "Hot air balloons - from the outside.",
    location: "Teotihuacan, MX",
    date: "2023-11-01",
    width: 1440,
    height: 967,
  },
  {
    id: "f3ce7aa1-38d8-4ec1-b939-983da5e87878",
    src: "assets/photos/20240813-4.jpg",
    caption: "Hot air balloons - from the inside.",
    location: "Teotihuacan, MX",
    date: "2023-11-01",
    width: 1020,
    height: 1440,
  },
  {
    id: "6f5c91c7-59c4-4d43-969b-5c8a45e11a0a",
    src: "assets/photos/20240813-5.jpg",
    caption: "The sun will never get to him now.",
    location: "Medano Beach, MX",
    date: "2023-11-03",
    width: 1440,
    height: 967,
  },
  {
    id: "578e57b8-6f75-4677-8448-4cf68b409101",
    src: "assets/photos/20240813-8.jpg",
    caption: "Behind the tuktuk.",
    location: "Bangkok, TH",
    date: "2023-12-29",
    width: 1062,
    height: 1440,
  },
  {
    id: "334965fd-92ca-44d1-b10d-faeeb2bab406",
    src: "assets/photos/20240813-9.jpg",
    caption: "A man and his vending machines.",
    location: "Tokyo, JP",
    date: "2024-03-26",
    width: 1440,
    height: 1054,
  },
  {
    id: "6c6c2fff-d277-4bc5-a57e-89dede5c5a01",
    src: "assets/photos/kim009660-r1-007-2-6c6c2fff.jpg",
    caption: "Adults in children parks doing adult things.",
    location: "Osaka, JP",
    date: "2024-07-02",
    width: 1440,
    height: 963,
  },
  {
    id: "e4717d90-91af-49e1-bc94-8bd7f7491f88",
    src: "assets/photos/m-p-sb-2055-e4717d90.jpg",
    caption:
      "Our lil impromptu courthouse wedding! We planned to just sign our documents in our sweatpants, but our families all came together to make this day so special and meaningful.",
    location: "Santa Barbara Courthouse, SB",
    date: "2024-08-14",
    width: 961,
    height: 1440,
  },
  {
    id: "d1576fc6-58be-405e-bc8a-c742f3ae1d26",
    src: "assets/photos/img-7220-d1576fc6.jpg",
    caption:
      "My first dance. I think I blacked out. The best day with the best people.",
    location: "Cebu, PH",
    date: "2025-05-24",
    width: 1440,
    height: 1080,
  },
  {
    id: "5328000e-9f1a-4749-8974-09bcec8d1d7d",
    src: "assets/photos/img-0229-5328000e.jpg",
    caption:
      "Did a little buddymoon post-wedding to bring friends island hopping and snorkeling! So many sweet memories made. :)",
    location: "Coron Islands, PH",
    date: "2025-05-28",
    width: 1079,
    height: 1440,
  },
  {
    id: "9aa3bc9c-6087-4212-9495-2995dd575981",
    src: "assets/photos/dscf3460-9aa3bc9c.jpg",
    caption:
      "This was my eldest sister's first ever hike - we did NOT realize it was (apparently) in the Top 10 hardest hikes lol.",
    location: "Huayna Picchu, PE",
    date: "2025-06-15",
    width: 1440,
    height: 960,
  },
  {
    id: "7a824fb8-7e1d-48fc-9a88-7ea31d4f768a",
    src: "assets/photos/dscf3541-7a824fb8.jpg",
    caption:
      "The sweetest baby donkey kept playing curiously near us. I remember loving this shot for ages.",
    location: "Cusco, PE",
    date: "2025-06-16",
    width: 960,
    height: 1440,
  },
  {
    id: "2e4c0200-9583-4f0e-9c70-de163b81c9f8",
    src: "assets/photos/dscf4085-2e4c0200.jpg",
    caption: "A man and his laundry.",
    location: "Bari, IT",
    date: "2025-10-26",
    width: 960,
    height: 1440,
  },
  {
    id: "6f53bf41-629e-41bb-ba90-dc2795106cdd",
    src: "assets/photos/dscf4178-6f53bf41.jpg",
    caption: "High school dance friends reunited in Italy for a wedding. <3",
    location: "Puglia, IT",
    date: "2025-10-29",
    width: 960,
    height: 1440,
  },
  {
    id: "599d947b-b481-49c5-ab86-7fb6871c3d93",
    src: "assets/photos/dscf4373-599d947b.jpg",
    caption: "Stayed in the cutest little inn with the prettiest entrance.",
    location: "Puglia, IT",
    date: "2025-11-03",
    width: 1440,
    height: 810,
  },
  {
    id: "f2a9de05-fa5c-4d85-b33f-0955542943b8",
    src: "assets/photos/img-8503-f2a9de05.jpg",
    caption:
      "The husband's first half marathon! He killed it. And I made sum frikin awesome signs.",
    location: "New York, NY",
    date: "2026-04-26",
    width: 665,
    height: 1440,
  },
  {
    id: "21192370-290f-4a5a-b081-57726478b597",
    src: "assets/photos/pict0230-21192370.jpg",
    caption:
      "Showcase day with my lovely guavas! Spend the best time this summer - life changing and impactful, to say the least.",
    location: "370 Jay St, BK",
    date: "2026-08-12",
    width: 1440,
    height: 1080,
  },
].map(withPhotoTimestamp);

export async function loadArchivePhotos() {
  const photosFromBundle = images.filter((photo) => !photo.excluded);
  let photosFromDb = [];

  try {
    const res = await fetch("./photos");
    if (res.ok) {
      photosFromDb = await res.json();
    }
  } catch {
    // the bundled catalog still works when the server is unavailable
  }

  return [...photosFromBundle, ...photosFromDb.map(withPhotoTimestamp)].sort(
    (a, b) => {
      if (a.timestamp === b.timestamp) return 0;
      return a.timestamp < b.timestamp ? -1 : 1;
    },
  );
}
