"use client";
import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  Accordion,
  AccordionItem,
  Button,
  Spinner,
  Tooltip,
} from "@heroui/react";
import { useAuthStore } from "@/store/authStore";
import { useParams, useRouter } from "next/navigation";
import { CourseProps, StripeSubscription } from "@/app/types";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";
import s from "./course.module.css";
import startCheckout from "@/api/startCheckout";
import getUserStripeSubscriptions from "@/api/getUserStripeSubscriptions";
import { Lock } from "lucide-react";
import MuxPlayerWrapper from "./MuxPlayer";
// import copyFirestoreDocument from "@/api/copyFirebaseDoc";

export default function CourseComponent() {
  const [courseData, setCourseData] = useState({} as CourseProps | undefined);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingCheckoutBtn, setLoadingCheckoutBtn] = useState(false);
  const [subscriptions, setSubscriptions] =
    useState<Array<StripeSubscription> | null>(null);
  const { user } = useAuthStore();
  const router = useRouter();
  const params = useParams();

  useEffect(() => {
    const fetchCourse = async () => {
      try {
        const coursesRef = collection(db, "courses");
        const q = query(coursesRef, where("url", "==", params.slug as string));
        const querySnapshot = await getDocs(q);
        querySnapshot.forEach((doc) => {
          if (doc.exists()) {
            // console.log(doc.data())
            setCourseData({ id: doc.id, ...doc.data() } as CourseProps);
          } else {
            console.log("No such course!");
          }
        });

        // const docRef = doc(db, "courses", params.slug as string);
        // const docSnap = await getDoc(docRef);
        // if (docSnap.exists()) {
        //   setCourseData(docSnap.data() as CourseProps);
        // } else {
        //   console.log("No such document!");
        // }
      } catch (error) {
        console.error("Failed to fetch course:", error);
      } finally {
        setLoadingCourses(false);
      }
    };

    fetchCourse();
  }, [params.slug]);

  useEffect(() => {
    if (user) {
      const unsubscribe = getUserStripeSubscriptions(setSubscriptions);
      return () => unsubscribe && unsubscribe();
    }
  }, [user]);

  // useEffect(() => {
  //   console.log(
  //     subscriptions?.some((sub) => sub?.product?.id == courseData?.id)
  //   );
  //   console.log(courseData)
  // }, [subscriptions, courseData]);

  const handleSubscribe = async () => {
    if (user) {
      try {
        setLoadingCheckoutBtn(true);
        const checkoutUrl = await startCheckout(courseData?.priceId as string);
        window.location.assign(checkoutUrl);
      } catch (error) {
        console.error("Failed to start checkout:", error);
        alert(
          error instanceof Error
            ? error.message
            : "There was a problem starting checkout."
        );
        setLoadingCheckoutBtn(false);
      }
    } else {
      router.push("/login");
    }
  };

  // const handleCopy = async () => {
  //   console.log('pressed')
  //   // old id -> new id
  //   await copyFirestoreDocument('courses', 'prod_UHkGgVFw6SUhHx', 'courses');
  //   console.log('clonning done')
  // }

  if (loadingCourses) {
    return (
      <div className="flex items-center justify-center h-screen">
        Loading...
      </div>
    );
  }

  return (
    <section>
      <div className="container p-5">
        <h2 className="text-center text-2xl md:text-3xl my-3">
          {courseData?.title}
        </h2>
        {courseData?.backgroundUrl ? (
          <div className="w-full mb-4">
            <video
              width={500}
              height={300}
              autoPlay
              muted
              loop
              playsInline
              className="w-full"
            >
              <source src={courseData.backgroundUrl} type="video/mp4" />
            </video>
          </div>
        ) : (
          <>
            <div className="block md:hidden">
              <Image
                src={courseData?.imagesUrl[0] as string}
                alt={courseData?.title as string}
                width={900}
                height={260}
                className="w-full object-cover md:w-[30%] mx-auto mb-4"
              />
            </div>
            <div className="hidden md:flex justify-center gap-4">
              {courseData?.imagesUrl.map((imageUrl, index) => (
                <div key={index} className="w-full md:w-[30%]">
                  <Image
                    src={imageUrl as string}
                    alt={courseData.title}
                    width={900}
                    height={260}
                    className="object-cover mx-auto mb-4"
                  />
                </div>
              ))}
            </div>
          </>
        )}
        <div className="flex flex-col w-full md:w-3/4 m-auto my-10 gap-8">
          {/* <Button onPress={handleCopy}>Clone course</Button> */}
          <p className="italic">{courseData?.description}</p>
          {courseData &&
          !subscriptions?.some((sub) => sub?.product?.id === courseData?.stripeProductId) ? (
            <div className="self-end flex flex-col items-end">
              <p className="text-xl">
                <span className="line-through text-base text-gray-500">{courseData?.oldPrice}$</span> {courseData?.price}$
                <span className="text-xs"> for 60 days</span>
              </p>

              <Button
                variant="solid"
                onPress={handleSubscribe}
                disabled={loadingCheckoutBtn || courseData?.status !== 'active'}
                className="w-full md:w-[170px] bg-gray-800 text-amber-50 rounded-none disabled:bg-gray-400 disabled:text-gray-700 disabled:cursor-not-allowed"
              >
                {loadingCheckoutBtn ? (
                  <Spinner size="sm" color="default" />
                ) : (
                  "Subscribe now"
                )}
              </Button>
            </div>
          ) : null}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xl">Course content </h3>
            {!subscriptions?.some(
              (sub) => sub?.product?.id === courseData?.stripeProductId,
            ) && (
              <Tooltip content="You need to subscribe to access the course content">
                <Lock size={18} />
              </Tooltip>
            )}
          </div>
          <div className="mb-4">
            <h5 className="text-large capitalize"><small>Level:</small> {courseData?.url}</h5>
            <small className="text-default-500">
              {courseData?.videos.length}{" "}
              {courseData?.videos.length == 1 ? "Video Lesson" : "Video Lessons"}
            </small>
          </div>
          {courseData?.videos ? (
            <Accordion
              selectionMode="multiple"
              isDisabled={
                !subscriptions?.some(
                  (sub) => sub?.product?.id === courseData?.stripeProductId,
                )
              }
            >
              {courseData.videos.map((video, index) => (
                <AccordionItem
                  key={index}
                  aria-label={`Accordion ${index + 1}`}
                  title={index + 1 + ". " + video?.title}
                >
                  {courseData &&
                    subscriptions &&
                    subscriptions.some(
                      (sub) => sub?.product?.id == courseData?.stripeProductId,
                    ) && <MuxPlayerWrapper playbackId={video.url} />}
                  <p
                    className={`mb-8 text-gray-600 ${s.accordionItem}`}
                    dangerouslySetInnerHTML={{
                      __html: video?.description || "",
                    }}
                  ></p>
                  {/* <p>Duration: {video?.duration} minutes</p> */}
                </AccordionItem>
              ))}
            </Accordion>
          ) : (
            <p>No videos available for this course.</p>
          )}
        </div>
      </div>
    </section>
  );
}
