// temp until i fill in info
function dateFromFilename(src) {
  const filename = src.split("/").at(-1);
  const date = filename.split("-")[0].split(".")[0];

  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(4, 6) || "1");
  const day = Number(date.slice(6, 8) || "1");

  return Date.UTC(year, month - 1, day);
}

export const images = [
  {
    id: "82603de2-177b-4db9-8a16-95d155dc508f",
    src: "assets/photos/20190201-1.jpg",
    width: 1440,
    height: 954,
  },
  {
    id: "ad2d197d-9947-466a-bd11-265874bd6305",
    src: "assets/photos/20190201-3.jpg",
    width: 1440,
    height: 954,
  },
  {
    id: "76212b63-9fdc-4a27-8bfc-33fd4a425aac",
    src: "assets/photos/20190201-4.jpg",
    width: 1440,
    height: 954,
  },
  {
    id: "f49e06b4-7e0f-4164-a00f-9a62e6eb0054",
    src: "assets/photos/20190401-1.jpg",
    width: 1440,
    height: 965,
  },
  {
    id: "a89d21dd-a75f-46f1-bea7-ab967c4ba0eb",
    src: "assets/photos/20201005-1.jpg",
    width: 954,
    height: 1440,
  },
  {
    id: "4c0cc189-14ee-40e3-a405-5e14f66efe44",
    src: "assets/photos/20201005-2.jpg",
    width: 1440,
    height: 955,
  },
  {
    id: "b5ca8e2a-58cd-4e88-9496-e0590dfb0ec8",
    src: "assets/photos/20201005-3.jpg",
    width: 1440,
    height: 955,
  },
  {
    id: "5a5bbc49-90f3-496b-bb73-1b9e08ce8f83",
    src: "assets/photos/20201005-4.jpg",
    width: 963,
    height: 1440,
  },
  {
    id: "9e9b6cc8-eafb-4b70-bde6-884524502b12",
    src: "assets/photos/20210902-1.jpg",
    width: 1440,
    height: 965,
  },
  {
    id: "38ff66aa-c056-498e-b801-ac91217ea5c6",
    src: "assets/photos/20210902-2.jpg",
    width: 1440,
    height: 965,
  },
  {
    id: "cb16cb8c-f965-4c28-8b7d-746a37543416",
    src: "assets/photos/20210902-3.jpg",
    width: 1440,
    height: 965,
  },
  {
    id: "f4cdbb42-56ba-42eb-8abf-04894dee74e9",
    src: "assets/photos/20210902-4.jpg",
    width: 1440,
    height: 965,
  },
  {
    id: "3b22bf13-33d9-46e2-8f86-94bbe1a85cf8",
    src: "assets/photos/20210902-5.jpg",
    width: 1440,
    height: 965,
  },
  {
    id: "935cbf4b-d444-4f68-8e13-4c2a2be63a55",
    src: "assets/photos/20210902-6.jpg",
    width: 1440,
    height: 965,
  },
  {
    id: "92b49795-9ce0-4957-b205-4706f3416ab8",
    src: "assets/photos/20210902-7.jpg",
    width: 965,
    height: 1440,
  },
  {
    id: "3a7575c2-fbd6-495c-90a5-9f54e7c3fe57",
    src: "assets/photos/20210902-8.jpg",
    width: 1440,
    height: 965,
  },
  {
    id: "1aaf7665-9963-464f-b97c-635a1d08f636",
    src: "assets/photos/20210902-9.jpg",
    width: 965,
    height: 1440,
  },
  {
    id: "558fd195-93a4-42e9-bd8d-acc99ee87e98",
    src: "assets/photos/20211221-1.jpg",
    width: 1440,
    height: 966,
  },
  {
    id: "d732c862-8d31-4c6b-bb95-54296a933eaf",
    src: "assets/photos/20211221-2.jpg",
    width: 1440,
    height: 966,
  },
  {
    id: "d9bfcbc4-71ba-4b80-b6b7-b94053dda0b7",
    src: "assets/photos/20211221-3.jpg",
    width: 1440,
    height: 966,
  },
  {
    id: "701bdce3-2e24-4ad2-8155-df3f07d8a5be",
    src: "assets/photos/20211221-4.jpg",
    width: 1440,
    height: 966,
  },
  {
    id: "780f5b79-4008-4ff5-8e63-64ccead32d7d",
    src: "assets/photos/20211221-5.jpg",
    width: 1440,
    height: 966,
  },
  {
    id: "310199bf-f9f9-460b-ad31-3c476d3869f1",
    src: "assets/photos/20211221-6.jpg",
    width: 1440,
    height: 966,
  },
  {
    id: "211cf546-ea47-48ed-87bd-497da4dec8ab",
    src: "assets/photos/20211221-7.jpg",
    width: 966,
    height: 1440,
  },
  {
    id: "a903cdb0-3c37-4c1f-aa9c-5fe26a632221",
    src: "assets/photos/20211221-8.jpg",
    width: 966,
    height: 1440,
  },
  {
    id: "4fdb2786-99ff-4fb2-8ad7-e53d82bd3757",
    src: "assets/photos/20211221-9.jpg",
    width: 1440,
    height: 966,
  },
  {
    id: "fbaf5ee8-3775-4fa5-8920-271cc6c9f644",
    src: "assets/photos/20220705-1.jpg",
    width: 1440,
    height: 954,
  },
  {
    id: "098d9b36-3cc9-4074-b90c-a355531d4b8e",
    src: "assets/photos/20220705-2.jpg",
    width: 1440,
    height: 954,
  },
  {
    id: "987086f2-64da-4caf-afeb-a1336cb0769c",
    src: "assets/photos/20220705-3.jpg",
    width: 1440,
    height: 954,
  },
  {
    id: "677a03d0-2684-4f7e-ba6c-866927a46e19",
    src: "assets/photos/20220705-4.jpg",
    width: 1440,
    height: 954,
  },
  {
    id: "f8a96b96-27b2-49af-a221-9e8df81a9a4c",
    src: "assets/photos/20220705-5.jpg",
    width: 1440,
    height: 954,
  },
  {
    id: "96053976-4fad-4e61-bae6-a4a3e6edd3b9",
    src: "assets/photos/20240813-1.jpg",
    width: 1440,
    height: 967,
  },
  {
    id: "b2007e1a-1f20-4890-9834-87a912eb0586",
    src: "assets/photos/20240813-2.jpg",
    width: 1440,
    height: 967,
  },
  {
    id: "02096f7d-5e6f-4fd6-8506-242af0fecd16",
    src: "assets/photos/20240813-3.jpg",
    width: 1440,
    height: 967,
  },
  {
    id: "f3ce7aa1-38d8-4ec1-b939-983da5e87878",
    src: "assets/photos/20240813-4.jpg",
    width: 1020,
    height: 1440,
  },
  {
    id: "6f5c91c7-59c4-4d43-969b-5c8a45e11a0a",
    src: "assets/photos/20240813-5.jpg",
    width: 1440,
    height: 967,
  },
  {
    id: "dad0ab7e-1f06-4146-95b8-83f00e87b60a",
    src: "assets/photos/20240813-6.jpg",
    width: 1440,
    height: 967,
  },
  {
    id: "48cc345f-a2b4-4ad0-88b4-61faf8a6fb76",
    src: "assets/photos/20240813-7.jpg",
    width: 1440,
    height: 967,
  },
  {
    id: "578e57b8-6f75-4677-8448-4cf68b409101",
    src: "assets/photos/20240813-8.jpg",
    width: 1062,
    height: 1440,
  },
  {
    id: "334965fd-92ca-44d1-b10d-faeeb2bab406",
    src: "assets/photos/20240813-9.jpg",
    width: 1440,
    height: 1054,
  },
  {
    id: "a665acb4-b896-447e-94c9-80692ca4be8a",
    src: "assets/photos/20240813-10.jpg",
    width: 1440,
    height: 1017,
  },
  {
    id: "93734c9d-78f4-4636-8d97-1bde29756e32",
    src: "assets/photos/20240813-11.jpg",
    width: 1440,
    height: 1025,
  },
  {
    id: "e9462948-9acd-455c-8053-2ad7e2de3574",
    src: "assets/photos/20240813-12.jpg",
    width: 934,
    height: 1440,
  },
  {
    id: "f87d3174-2df3-40f5-861d-2072425842c8",
    src: "assets/photos/20240813-13.jpg",
    width: 999,
    height: 1440,
  },
].map((img) => ({
  ...img,
  date: dateFromFilename(img.src),
}));
