import { Fragment } from "react";
import { parseBlocks, parseInline } from "../utils/formatText";

function Inline({ text }) {
  return parseInline(text).map((part, index) =>
    part.bold ? (
      <strong key={index} className="font-semibold text-gray-800">
        {part.text}
      </strong>
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    )
  );
}

// Shows admin-typed text as paragraphs, sub-headings and bullet lists.
export default function FormattedText({ text }) {
  return parseBlocks(text).map((block, index) => {
    if (block.type === "heading") {
      return (
        <h2 key={index} className="mb-2 mt-6 text-xl font-bold text-gray-900 first:mt-0">
          <Inline text={block.text} />
        </h2>
      );
    }
    if (block.type === "list") {
      return (
        <ul key={index} className="mb-4 list-disc space-y-1.5 pl-5 last:mb-0">
          {block.items.map((item, itemIndex) => (
            <li key={itemIndex}>
              <Inline text={item} />
            </li>
          ))}
        </ul>
      );
    }
    return (
      <p key={index} className="mb-4 last:mb-0">
        <Inline text={block.text} />
      </p>
    );
  });
}
