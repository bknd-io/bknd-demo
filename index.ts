import {
   em,
   entity,
   systemEntity,
   text,
   boolean,
   jsonSchema,
   media,
   medium,
   libsql,
} from "bknd";
import { serve, registerLocalMediaAdapter } from "bknd/adapter/node";
import { secureRandomString } from "bknd/utils";
import { readFile } from "node:fs/promises";
import { createClient } from "@libsql/client";
import fixtures from "./fixtures/data.json";

const local = registerLocalMediaAdapter();

const schema = em(
   {
      posts: entity("posts", {
         title: text(),
         content: text({
            html_config: {
               element: "textarea",
               props: { rows: 4 },
            },
            hidden: ["table"],
         }),
         active: boolean(),
         tags: jsonSchema({
            schema: {
               type: "array",
               items: {
                  type: "string",
               },
               default: [],
            },
         }),
         images: media(),
      }),
      comments: entity("comments", {
         content: text().required(),
      }),
      users: systemEntity("users", {
         avatar: medium(),
      }),
      media: systemEntity("media", {}),
   },
   ({ relation }, { posts, comments, users, media }) => {
      relation(comments).manyToOne(posts);
      relation(posts).manyToOne(users).polyToMany(media, {
         mappedBy: "images",
      });
      relation(users).polyToOne(media, {
         mappedBy: "avatar",
      });
   }
);

serve({
   connection: libsql(createClient({ url: ":memory:" })),
   initialConfig: {
      server: {
         mcp: {
            enabled: true,
            path: "/mcp",
         },
      },
      auth: {
         enabled: true,
         jwt: {
            issuer: "stackblitz-example",
            secret: secureRandomString(64),
         },
      },
      data: schema.toJSON(),
      media: {
         enabled: true,
         adapter: local({
            path: "./uploads",
         }),
      },
   },
   options: {
      seed: async (ctx) => {
         await ctx.app.createUser({
            email: "sample@stackblitz.com",
            password: "12345678",
         });

         const api = ctx.app.getApi();
         for (const [entity, items] of Object.entries(fixtures)) {
            for (const { _files = [], ...item } of items) {
               let result: any;
               if (entity == "users") {
                  await ctx.app.createUser({
                     email: (item as any).email,
                     password: (item as any).password,
                  });
               } else {
                  const res = await ctx.em.mutator(entity).insertOne(item);
                  result = res.data;
               }

               for (const { path, reference, ...rest } of _files) {
                  const file = await readFile(path);
                  await api.media.uploadToEntity(
                     entity,
                     (rest as any).id || result.id,
                     reference,
                     file
                  );
               }
            }
         }
      },
   },
});
